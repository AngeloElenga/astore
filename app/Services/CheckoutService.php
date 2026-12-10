<?php

namespace App\Services;

use App\Enums\CheckoutStatus;
use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Models\Address;
use App\Models\Checkout;
use App\Models\DeliveryPass;
use App\Models\Order;
use App\Models\PriceOffer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Support\Cities;
use App\Support\Communes;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public function __construct(
        private PlatformSettings $settings,
        private DistanceCalculator $distance,
        private ExchangeRateService $fx,
        private Notifier $notifier,
        private PromoCodeService $promos,
        private GroupBuyService $groupBuys,
        private SubscriptionService $subscriptions,
        private DeliveryPassService $passes,
        private WishlistService $wishlists,
        private FulfillmentService $fulfillment,
    ) {}

    /**
     * Livraison groupée du dernier panier calculé : possible ou non, et économie sur les frais de livraison
     * (dans la devise de paiement). Lue par le devis pour proposer l'option au client.
     *
     * @var array{possible: bool, applied: bool, reason: ?string, saving: float, shops: int}|null
     */
    public ?array $groupInfo = null;

    /**
     * Valide un panier : crée le panier à payer et ses commandes (non payées), réserve le stock.
     *
     * @param  array<int, array{product_id:int, quantity:int}>  $items
     */
    public function place(
        User $client,
        ?Address $address,
        array $items,
        PaymentMethod $method,
        Currency $payIn,
        ?string $notes = null,
        ?string $promoCode = null,
        bool $groupDelivery = false,
        array $fulfillment = [],
    ): Checkout {
        $settings = $this->settings->all();
        $this->groupInfo = null;

        return DB::transaction(function () use ($client, $address, $items, $method, $payIn, $notes, $settings, $promoCode, $groupDelivery, $fulfillment) {
            // Une ligne = un produit, ou un produit dans une variante (taille M rouge…)
            $wanted = collect($items)->map(fn (array $i) => [
                'product_id' => (int) $i['product_id'],
                'variant_id' => isset($i['variant_id']) ? (int) $i['variant_id'] : null,
                'quantity' => (int) $i['quantity'],
                'offer_id' => isset($i['offer_id']) ? (int) $i['offer_id'] : null,
                'group_buy' => filled($i['group_buy'] ?? null) ? (string) $i['group_buy'] : null,
                'wishlist_item_id' => isset($i['wishlist_item_id']) ? (int) $i['wishlist_item_id'] : null,
            ]);

            // Cadeau d'une liste d'envies : livré chez l'organisateur si c'est son choix (adresse cachée à l'acheteur)
            [$wishlist, $ownerAddress] = $this->wishlists->forCheckout($client, $wanted);
            $address = $ownerAddress ?? $address;

            $products = Product::query()
                ->purchasable()
                ->with(['vendor.vendorProfile', 'variants'])
                ->whereIn('id', $wanted->pluck('product_id')->unique()->all())
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $variants = ProductVariant::query()
                ->whereIn('id', $wanted->pluck('variant_id')->filter()->all())
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lines = $this->assertAvailable($wanted, $products, $variants);
            $lines = $this->applyOffers($lines, $wanted, $client);
            $lines = $this->applyGroupBuy($lines, $wanted, $client, $method);

            // Mode de remise par boutique : livreur AStore, retrait en boutique ou livraison par la boutique.
            // Une réservation avec acompte (véhicule…) se fait seule et se remet à la boutique.
            $deposit = $this->fulfillment->assertDepositAlone($lines, $wanted, $promoCode);
            $modes = $this->fulfillment->resolve($products, $fulfillment, $deposit, $wishlist !== null);
            $delivered = $products->filter(fn (Product $p) => $modes[$p->vendor_id] !== FulfillmentService::PICKUP);

            // Une adresse n'est utile que si quelque chose est livré
            if ($delivered->isNotEmpty()) {
                if (! $address) {
                    throw ValidationException::withMessages(['address_id' => ['Choisissez une adresse de livraison.']]);
                }
                if ($address->latitude === null || $address->longitude === null) {
                    throw ValidationException::withMessages([
                        'address_id' => ["Cette adresse n'a pas de position GPS. Placez-la sur la carte pour calculer la livraison."],
                    ]);
                }
            }

            $distances = ($delivered->isNotEmpty() ? $this->distancesByVendor($delivered, $address, $settings['delivery']) : [])
                + $products->pluck('vendor_id')->unique()->mapWithKeys(fn ($id) => [$id => 0.0])->all();

            // Un brouillon par vendeur + devise, avec les montants dans la devise des produits
            $drafts = $lines
                ->groupBy(fn (array $l) => $l['product']->vendor_id.'|'.$l['product']->currency->value)
                ->map(fn (Collection $group) => $this->draft($group, $distances, $settings, $modes))
                ->values();

            // Livraison groupée : un seul livreur passe dans toutes les boutiques, frais réduits
            [$drafts, $this->groupInfo] = $this->groupDelivery($drafts, $products, $settings, $groupDelivery);

            // Le taux n'est nécessaire que si une commande n'est pas dans la devise de paiement
            $needsRate = $drafts->contains(fn (array $d) => $d['currency'] !== $payIn);
            $rate = $needsRate ? $this->fx->usable($settings['fx']) : null;
            $rateValue = $rate ? (float) $rate->rate : 0.0;
            $margin = $needsRate ? (float) $settings['fx']['margin_percent'] : 0.0;

            // Montants à payer, dans la devise de paiement
            $drafts = $drafts->map(function (array $d) use ($payIn, $rateValue, $margin) {
                $d['subP'] = $this->toPayCurrency($d['subtotal'], $d['currency'], $payIn, $rateValue, $margin);
                $d['delP'] = $this->toPayCurrency($d['delivery'], $d['currency'], $payIn, $rateValue, $margin);
                $d['saveP'] = $this->toPayCurrency($d['groupSaving'] ?? 0, $d['currency'], $payIn, $rateValue, $margin);

                return $d;
            });
            if ($this->groupInfo) {
                $this->groupInfo['saving'] = (float) $this->money((int) $drafts->sum('saveP'));
            }

            // Code promo : remise dans la devise de chaque commande, puis dans la devise de paiement
            $promo = filled($promoCode) ? $this->promos->usable($promoCode, $client, $settings) : null;

            if ($promo) {
                $drafts = $this->promos->apply($promo, $drafts);
            }

            $drafts = $drafts->map(function (array $d) use ($payIn, $rateValue, $margin, $settings) {
                $d['discountQ'] ??= 0;
                $d['fundedBy'] ??= null;
                $d['promoId'] ??= null;
                $d['discP'] = $d['discountQ'] > 0
                    ? min($this->toPayCurrency($d['discountQ'], $d['currency'], $payIn, $rateValue, $margin), $d['subP'])
                    : 0;

                // Code boutique : la commission AStore porte sur le prix remisé
                if ($d['fundedBy'] === 'vendor') {
                    $d['commission'] = (int) round(($d['subtotal'] - $d['discountQ']) * $this->subscriptions->commissionPercent($d['vendorId'], $settings) / 100);
                }

                return $d;
            });

            $basketDiscount = (int) $drafts->sum('discP');

            // Frais de service du client : UNE fois par panier, répartis entre les commandes
            $basketSubtotal = (int) $drafts->sum('subP');
            $basketDelivery = (int) $drafts->sum('delP');
            $clientFee = $this->clientFee($basketSubtotal, $payIn, $settings['fees']);
            $shares = $this->allocate($clientFee, $drafts->pluck('subP')->all(), $payIn);

            $drafts = $drafts->map(function (array $d, int $i) use ($shares) {
                $d['feeP'] = $shares[$i];
                $d['chargeP'] = $d['subP'] + $d['delP'] + $d['feeP'] - $d['discP'];

                return $d;
            });

            // Abonnement livraison du client : remise sur chaque course (payée par AStore, le livreur garde sa part)
            $pass = $address && $delivered->isNotEmpty() ? $this->passes->usableFor($client, $address) : null;
            $left = $pass?->remaining() ?? 0;
            $drafts = $drafts->map(function (array $d) use ($pass, &$left, $payIn, $rateValue, $margin) {
                $d['passQ'] = 0;
                $d['passP'] = 0;
                if ($pass && $left > 0 && $d['delivery'] > 0 && $d['mode'] === FulfillmentService::DRIVER) {
                    $q = $this->fx->roundFor($this->passes->discountCents($pass, $d['delivery'], $d['currency']), $d['currency']);
                    $p = min($this->toPayCurrency($q, $d['currency'], $payIn, $rateValue, $margin), $d['delP']);
                    if ($q > 0 && $p > 0) {
                        $d['passQ'] = $q;
                        $d['passP'] = $p;
                        $d['chargeP'] -= $p;
                        $left--;
                    }
                }

                return $d;
            });
            $basketPass = (int) $drafts->sum('passP');

            if ($method === PaymentMethod::Cash) {
                $this->assertCashWithoutDriver($drafts, $payIn, $settings['cash']);
            }
            $this->assertCashAllowed($client, $method, $payIn, $drafts, $settings['cash']);

            $isCash = $method === PaymentMethod::Cash;
            $checkout = Checkout::create([
                'client_id' => $client->id,
                'payment_method' => $method,
                'payment_currency' => $payIn,
                'exchange_rate' => $rate?->rate,
                'fx_margin_percent' => $margin,
                'subtotal' => $this->money($basketSubtotal),
                'delivery_fee' => $this->money($basketDelivery),
                'client_fee' => $this->money($clientFee),
                'promo_code_id' => $promo?->id,                                                              // ← ajouté
                'discount_amount' => $this->money($basketDiscount),                                            // ← ajouté
                'total' => $this->money($basketSubtotal + $basketDelivery + $clientFee - $basketDiscount - $basketPass),
                'status' => $isCash ? CheckoutStatus::CashDue : CheckoutStatus::PendingPayment,
                'expires_at' => $isCash ? null : now()->addMinutes((int) $settings['payment']['pending_minutes']),
            ]);

            $orders = [];

            // Livraison groupée : un seul code de livraison à donner au livreur pour tout le panier
            $grouped = (bool) ($this->groupInfo['applied'] ?? false);
            $sharedCode = $grouped ? str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT) : null;

            $gift = $wishlist ? [
                'wishlist' => $wishlist,
                'owner' => $ownerAddress ? $wishlist->user : null,
                'items' => $wanted->mapWithKeys(fn ($w) => [$w['product_id'].':'.($w['variant_id'] ?? 0) => $w['wishlist_item_id']])->all(),
            ] : null;

            foreach ($drafts as $d) {
                $orders[] = $this->createOrder($checkout, $client, $address, $d, $payIn, $needsRate ? $rateValue : null, $isCash, $notes,
                    $grouped ? $checkout->id : null, $sharedCode, $pass, $gift);
            }

            // Les livraisons remisées sont comptées tout de suite (rendues si la commande est annulée)
            $used = collect($orders)->filter(fn (Order $o) => (float) $o->pass_discount_amount > 0)->count();
            if ($pass && $used > 0) {
                $pass->increment('deliveries_used', $used);
            }

            // Garde-fou : le panier doit valoir exactement la somme de ses commandes
            $ordersTotal = (int) collect($orders)->sum(fn (Order $o) => $this->cents($o->charge_amount));
            if ($ordersTotal !== $this->cents($checkout->total)) {
                throw new \RuntimeException("Total du panier incohérent ({$checkout->total} contre ".$this->money($ordersTotal).').');
            }

            // Une commande en espèces est tout de suite actionnable : le vendeur est prévenu sans attendre un paiement
            if ($isCash) {
                foreach ($orders as $order) {
                    $this->notifier->newOrder($order->load('vendor'));
                    if ($gift) {
                        DB::afterCommit(fn () => $this->wishlists->giftPlaced($order));
                    }
                }
            }

            return $checkout->load(['orders.items', 'orders.vendor:id,name,rating_average,rating_count', 'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city,offers_pickup,offers_own_delivery,own_delivery_fee,pickup_instructions', 'payments']);
        });
    }

    private function draft(Collection $group, array $distances, array $settings, array $modes): array
    {
        $first = $group->first()['product'];
        $currency = $first->currency;
        $mode = $modes[$first->vendor_id] ?? FulfillmentService::DRIVER;
        $size = $this->fulfillment->sizeOf($group->pluck('product'));

        $subtotal = (int) $group->sum(fn (array $l) => $this->cents($l['unit']) * $l['quantity']);
        // Livreur AStore : distance + supplément colis volumineux ; boutique qui livre : ses frais ; retrait : rien
        $delivery = match ($mode) {
            FulfillmentService::DRIVER => $this->deliveryFeeCents($currency, $distances[$first->vendor_id], $settings['delivery'])
                + $this->fulfillment->surchargeCents($size, $currency),
            FulfillmentService::VENDOR => $this->fulfillment->vendorFeeCents($first->vendor->vendorProfile, $currency),
            default => 0,
        };
        // Commission de la formule d'abonnement de la boutique (ou commission générale si les abonnements sont coupés)
        $rate = $this->subscriptions->commissionPercent((int) $first->vendor_id, $settings);
        $commission = (int) round($subtotal * $rate / 100);
        $deliveryCommission = $mode === FulfillmentService::DRIVER ? $this->fx->roundFor(
            (int) round($delivery * $settings['fees']['delivery_commission_percent'] / 100),
            $currency
        ) : 0;

        // Réservation avec acompte : seul l'acompte est payé en ligne ; la commission porte sur le prix complet,
        // dans la limite de l'acompte ; le reste est payé à la boutique lors de la remise
        $isDeposit = $this->fulfillment->isDepositProduct($first);
        $balance = 0;
        if ($isDeposit) {
            $full = $subtotal;
            $subtotal = $this->fulfillment->depositCents($full, (int) $first->deposit_percent, $currency);
            $balance = $full - $subtotal;
            $commission = min($commission, $subtotal);
        }

        return [
            'group' => $group,
            'vendorId' => $first->vendor_id,
            'currency' => $currency,
            'km' => $distances[$first->vendor_id],
            'subtotal' => $subtotal,
            'delivery' => $delivery,
            'commission' => $commission,
            'deliveryCommission' => $deliveryCommission,
            'groupBuy' => $group->first()['groupBuy'] ?? null,
            'mode' => $mode,
            'size' => $size,
            'isDeposit' => $isDeposit,
            'balance' => $balance,
        ];
    }

    private function createOrder(
        Checkout $checkout,
        User $client,
        ?Address $address,
        array $d,
        Currency $payIn,
        ?float $rate,
        bool $isCash,
        ?string $notes,
        ?string $deliveryGroup = null,
        ?string $sharedCode = null,
        ?DeliveryPass $pass = null,
        ?array $gift = null,
    ): Order {
        $crossCurrency = $d['currency'] !== $payIn;

        // Part des frais client, ramenée dans la devise de la commande (à titre indicatif)
        $feeQ = $this->fx->roundFor(
            $this->fx->convertCents($d['feeP'], $payIn, $d['currency'], $rate ?? 0.0),
            $d['currency']
        );

        $profile = $d['group']->first()['product']->vendor->vendorProfile;

        // Retrait en boutique : le « lieu de remise » est la boutique elle-même
        $pickup = $d['mode'] === FulfillmentService::PICKUP;
        $dest = $pickup ? [
            'street' => $profile->street, 'district' => $profile->district, 'commune' => $profile->commune, 'city' => $profile->city,
            'postal' => null, 'country' => 'RDC', 'lat' => $profile->latitude, 'lng' => $profile->longitude,
        ] : [
            'street' => $address->street, 'district' => $address->district,
            'commune' => $address->commune ?? Communes::guessIn($address->city, $address->district, $address->street), 'city' => $address->city,
            'postal' => $address->postal_code, 'country' => $address->country ?? 'RDC', 'lat' => $address->latitude, 'lng' => $address->longitude,
        ];

        $order = Order::create([
            'order_number' => $this->generateOrderNumber(),
            'checkout_id' => $checkout->id,
            'delivery_group' => $deliveryGroup,
            'group_buy_id' => $d['groupBuy']?->id,
            'group_hold' => $d['groupBuy'] !== null,   // attend que le groupe soit complet
            'client_id' => $client->id,
            'vendor_id' => $d['vendorId'],
            'status' => OrderStatus::EnAttente,
            'fulfillment' => $d['mode'],
            'size_class' => $d['size'],
            'is_deposit' => $d['isDeposit'],
            'balance_due' => $d['isDeposit'] ? $this->money($d['balance']) : null,
            'payment_status' => $isCash ? OrderPaymentStatus::CashDue : OrderPaymentStatus::Unpaid,
            'currency' => $d['currency'],
            'payment_currency' => $payIn,
            'fx_rate' => $crossCurrency ? $rate : null,
            'subtotal' => $this->money($d['subtotal']),
            'delivery_fee' => $this->money($d['delivery']),
            'service_fee' => $this->money($feeQ),
            'commission_amount' => $this->money($d['commission']),
            'delivery_commission_amount' => $this->money($d['deliveryCommission']),
            'promo_code_id' => $d['promoId'],
            'discount_amount' => $this->money($d['discountQ']),
            'discount_funded_by' => $d['fundedBy'],
            'total' => $this->money($d['subtotal'] + $d['delivery'] + $feeQ - $d['discountQ'] - ($d['passQ'] ?? 0)),
            'delivery_pass_id' => ($d['passQ'] ?? 0) > 0 ? $pass?->id : null,
            'pass_discount_amount' => $this->money($d['passQ'] ?? 0),
            'gift_for_user_id' => $gift['owner']?->id ?? null,
            'recipient_name' => $gift['owner']?->name ?? null,
            'recipient_phone' => $gift['owner']?->phone ?? null,
            'charge_amount' => $this->money($d['chargeP']),
            'delivery_street' => $dest['street'],
            'delivery_district' => $dest['district'],
            'delivery_commune' => $dest['commune'],
            'pickup_commune' => $profile->commune,
            'pickup_city' => Cities::of($profile->city),
            'delivery_city' => $dest['city'],
            'delivery_postal_code' => $dest['postal'],
            'delivery_country' => $dest['country'],
            'delivery_latitude' => $dest['lat'],
            'delivery_longitude' => $dest['lng'],
            'distance_km' => $d['km'],
            'pickup_latitude' => $profile->latitude,
            'pickup_longitude' => $profile->longitude,
            'notes' => $gift ? trim('🎁 Cadeau (liste « '.$gift['wishlist']->title.' »). '.(string) $notes) : $notes,
            'delivery_code' => $sharedCode ?? str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
            'pickup_code' => str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
        ]);

        $order->statusHistory()->create([
            'status' => OrderStatus::EnAttente,
            'user_id' => $client->id,
        ]);

        foreach ($d['group'] as $line) {
            /** @var Product $product */
            $product = $line['product'];
            $variant = $line['variant'];
            $quantity = $line['quantity'];

            $order->items()->create([
                'product_id' => $product->id,
                'variant_id' => $variant?->id,
                'product_name' => $product->name,
                'variant_label' => $variant?->label(),
                'unit_price' => $line['unit'],
                'price_offer_id' => ($line['offer'] ?? null)?->id,
                'wishlist_item_id' => $gift['items'][$product->id.':'.($variant?->id ?? 0)] ?? null,
                'quantity' => $quantity,
                'total' => $this->money($this->cents($line['unit']) * $quantity),
            ]);

            // Réservation : le stock est retiré tout de suite, et remis si le paiement n'aboutit pas
            $before = $product->stock;
            $variantBefore = $variant?->stock;
            $variant?->decrement('stock', $quantity);
            $product->decrement('stock', $quantity);

            // Alerte de stock bas, au seuil choisi par la boutique, une seule fois au passage du seuil.
            // Envoyée seulement si la commande est vraiment enregistrée (pas pendant un simple devis).
            $threshold = $product->lowStockThreshold();
            if ($threshold > 0) {
                $crossed = $variant
                    ? $variantBefore > $threshold && $variant->stock <= $threshold
                    : $before > $threshold && $product->stock <= $threshold;
                if ($crossed) {
                    $left = $variant ? $variant->stock : $product->stock;
                    $label = $variant?->label();
                    DB::afterCommit(fn () => $this->notifier->lowStock($product, $left, $label));
                }
            }
        }

        return $order;
    }

    private function toPayCurrency(int $cents, Currency $from, Currency $to, float $rate, float $margin): int
    {
        return $this->fx->roundFor($this->fx->convertCents($cents, $from, $to, $rate, $margin), $to);
    }

    /** Frais client : pourcentage du panier, avec un minimum, arrondi à l'unité de la devise. */
    private function clientFee(int $basketSubtotal, Currency $payIn, array $fees): int
    {
        $byPercent = (int) round($basketSubtotal * $fees['client_percent'] / 100);
        $minimum = $this->cents($fees['client_minimum'][$payIn->value]);

        return $this->fx->roundFor(max($byPercent, $minimum), $payIn);
    }

    /** Répartit un montant proportionnellement aux poids, sans perdre un centime. */
    private function allocate(int $total, array $weights, Currency $currency): array
    {
        $step = $this->fx->step($currency);
        $units = intdiv($total, $step);
        $sum = array_sum($weights);

        $shares = $sum > 0
            ? array_map(fn ($w) => intdiv($units * $w, $sum), $weights)
            : array_fill(0, count($weights), 0);

        $left = $units - array_sum($shares);

        // Le reste va aux commandes les plus lourdes
        arsort($weights);
        foreach (array_keys($weights) as $i) {
            if ($left <= 0) {
                break;
            }
            $shares[$i]++;
            $left--;
        }

        return array_map(fn ($u) => $u * $step, $shares);
    }

    /**
     * Espèces sans livreur AStore : possible seulement pour un retrait en boutique (si l'admin l'autorise).
     * La boutique encaisse tout ; la part d'AStore devient une dette déduite de ses prochains gains,
     * plafonnée pour ne jamais laisser une boutique accumuler trop.
     */
    private function assertCashWithoutDriver(Collection $drafts, Currency $payIn, array $cash): void
    {
        $online = 'Le retrait en boutique, la livraison par la boutique et les réservations avec acompte se paient en ligne (mobile money ou portefeuille).';
        $ledger = app(LedgerService::class);

        foreach ($drafts as $d) {
            if ($d['mode'] === FulfillmentService::DRIVER) {
                continue;
            }
            if ($d['mode'] !== FulfillmentService::PICKUP || $d['isDeposit'] || ! ($cash['pickup_allowed'] ?? false)) {
                throw ValidationException::withMessages(['payment_method' => [$online]]);
            }

            // Part d'AStore sur cette commande (commission + frais de service), que la boutique devra
            $owed = $d['chargeP'] - ($d['subP'] - $this->toPayCurrencyCommission($d, $payIn));
            // Ce qu'elle doit déjà, et ce qu'elle devra pour ses retraits en espèces pas encore remis
            $pending = (int) round((float) Order::where('vendor_id', $d['vendorId'])->where('fulfillment', FulfillmentService::PICKUP)
                ->where('payment_status', OrderPaymentStatus::CashDue->value)->whereNull('settled_at')
                ->where('status', '!=', OrderStatus::Annulee->value)->where('payment_currency', $payIn->value)
                ->selectRaw('COALESCE(SUM(charge_amount - subtotal + commission_amount), 0) as owed')->value('owed') * 100);
            $balance = $ledger->balance(LedgerAccount::Vendor, (int) $d['vendorId'], $payIn);
            $max = $this->cents((float) ($cash['vendor_max_debt'][$payIn->value] ?? 0));

            if ($balance - $pending - $owed < -$max) {
                $shop = $d['group']->first()['product']->vendor->vendorProfile?->business_name ?? 'Cette boutique';
                throw ValidationException::withMessages(['payment_method' => [
                    "« {$shop} » n’accepte plus les espèces pour le moment : payez en ligne (mobile money ou portefeuille).",
                ]]);
            }
        }
    }

    /** Commission d'une commande, dans la devise de paiement (les espèces imposent la même devise). */
    private function toPayCurrencyCommission(array $d, Currency $payIn): int
    {
        return $d['currency'] === $payIn ? (int) $d['commission'] + ($d['fundedBy'] === 'vendor' ? (int) $d['discountQ'] : 0) : $d['subP'];
    }

    private function assertCashAllowed(
        User $client,
        PaymentMethod $method,
        Currency $payIn,
        Collection $drafts,
        array $cash
    ): void {
        if ($method !== PaymentMethod::Cash) {
            return;
        }

        $max = (float) $cash['max_per_order'][$payIn->value];
        $error = null;

        if (! $cash['enabled']) {
            $error = "Le paiement en espèces n'est pas disponible.";
        } elseif ($drafts->contains(fn (array $d) => $d['currency'] !== $payIn)) {
            $error = "Le paiement en espèces n'est possible que pour un panier dans une seule devise : choisissez la devise des produits.";
        } elseif (Order::where('client_id', $client->id)->where('status', OrderStatus::Livree->value)->count()
                  < (int) $cash['min_completed_orders']) {
            $error = 'Le paiement en espèces est réservé aux clients ayant déjà reçu une commande.';
        } elseif ((int) $client->failed_deliveries >= max(1, (int) ($cash['max_failed_deliveries'] ?? 2))) {
            $error = 'Le paiement en espèces n’est plus disponible sur votre compte après plusieurs livraisons non réceptionnées : payez par mobile money.';
        } elseif ($drafts->contains(fn (array $d) => $d['chargeP'] > $this->cents($max))) {
            $error = "Le paiement en espèces est limité à {$max} {$payIn->value} par commande.";
        }

        if ($error) {
            throw ValidationException::withMessages(['payment_method' => [$error]]);
        }
    }

    /**
     * Vérifie chaque ligne (produit, variante, stock) et la complète : produit, variante, prix unitaire.
     *
     * @return Collection<int, array{product: Product, variant: ?ProductVariant, quantity: int, unit: string}>
     */
    /**
     * Prix négociés : une ligne avec offer_id prend le prix convenu (s'il est encore valable,
     * au nom de ce client, pour ce produit et cette option, et dans la quantité convenue).
     */
    private function applyOffers(Collection $lines, Collection $wanted, User $client): Collection
    {
        $ids = $wanted->pluck('offer_id')->filter()->unique()->values();
        if ($ids->isEmpty()) {
            return $lines;
        }

        $offers = PriceOffer::whereIn('id', $ids)->where('client_id', $client->id)->lockForUpdate()->get()->keyBy('id');
        $errors = [];

        $lines = $lines->values()->map(function (array $line, int $i) use ($wanted, $offers, &$errors) {
            $offerId = $wanted->values()[$i]['offer_id'] ?? null;
            if (! $offerId) {
                return $line + ['offer' => null];
            }

            $offer = $offers->get($offerId);
            $name = $line['product']->name;

            if (! $offer || ! $offer->usable()
                || (int) $offer->product_id !== (int) $line['product']->id
                || (int) ($offer->variant_id ?? 0) !== (int) ($line['variant']?->id ?? 0)) {
                $errors[] = "Le prix négocié pour « {$name} » n'est plus valable : retirez l'article et rajoutez-le au prix affiché.";

                return $line + ['offer' => null];
            }
            if ($line['quantity'] > $offer->quantity) {
                $errors[] = "Le prix négocié pour « {$name} » vaut pour {$offer->quantity} article(s) au maximum.";

                return $line + ['offer' => null];
            }

            // Si le prix affiché est devenu plus bas (promotion), le client garde le meilleur des deux
            $line['unit'] = (string) min((float) $offer->agreed_price, (float) $line['unit']);
            $line['offer'] = $offer;

            return $line;
        });

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $lines;
    }

    /**
     * Achat groupé : la ligne prend le prix de groupe. Un achat groupé se commande seul et se paie d'avance
     * (mobile money) : l'argent est remboursé si le groupe n'est pas complet à temps.
     */
    private function applyGroupBuy(Collection $lines, Collection $wanted, User $client, PaymentMethod $method): Collection
    {
        if ($wanted->pluck('group_buy')->filter()->isEmpty()) {
            return $lines->map(fn (array $l) => $l + ['groupBuy' => null]);
        }

        if ($wanted->count() > 1) {
            throw ValidationException::withMessages(['items' => ["Un achat groupé se commande seul : validez d'abord vos autres articles, ou retirez-les du panier."]]);
        }
        if ($method !== PaymentMethod::MobileMoney) {
            throw ValidationException::withMessages(['payment_method' => ["L'achat groupé se paie d'avance par mobile money : vous êtes remboursé si le groupe n'est pas complet."]]);
        }

        $line = $lines->first();
        if (($line['offer'] ?? null) !== null) {
            throw ValidationException::withMessages(['items' => ['Un prix négocié ne se combine pas avec un achat groupé.']]);
        }

        $group = $this->groupBuys->forCheckout($client, $line['product'], $line['variant'], (string) $wanted->first()['group_buy'], $line['quantity']);

        // Le client garde le meilleur prix si une promotion passe en dessous du prix de groupe
        $line['unit'] = (string) min((float) $group->unit_price, (float) $line['unit']);
        $line['groupBuy'] = $group;

        return collect([$line]);
    }

    /**
     * Livraison groupée : la boutique la plus chère en livraison garde ses frais, les autres ont une remise.
     * Possible si les boutiques sont proches les unes des autres et pas trop nombreuses.
     *
     * @return array{0: Collection, 1: ?array}
     */
    private function groupDelivery(Collection $drafts, Collection $products, array $settings, bool $wanted): array
    {
        $vendors = $drafts->pluck('vendorId')->unique()->values();

        // Retrait, livraison par la boutique ou colis volumineux : chaque boutique part de son côté
        if ($vendors->count() >= 2 && $drafts->contains(fn (array $d) => $d['mode'] !== FulfillmentService::DRIVER || $d['size'] !== 'standard')) {
            $reason = 'La livraison groupée concerne les colis standard livrés par un livreur AStore.';
            if ($wanted) {
                throw ValidationException::withMessages(['grouped_delivery' => [$reason]]);
            }

            return [$drafts, ['possible' => false, 'applied' => false, 'reason' => $reason, 'saving' => 0.0, 'shops' => $vendors->count()]];
        }

        if ($vendors->count() < 2 || $drafts->contains(fn (array $d) => $d['groupBuy'] !== null)) {
            if ($wanted && $vendors->count() < 2) {
                throw ValidationException::withMessages(['grouped_delivery' => ['La livraison groupée concerne les paniers de plusieurs boutiques.']]);
            }

            return [$drafts, null];
        }

        $rules = $settings['delivery'];
        $reason = null;

        if (! ($settings['features']['grouped_delivery'] ?? false)) {
            $reason = "La livraison groupée n'est pas disponible pour le moment.";
        } elseif ($vendors->count() > (int) $rules['group_max_shops']) {
            $reason = "La livraison groupée est possible jusqu'à ".(int) $rules['group_max_shops'].' boutiques.';
        } else {
            // Toutes les boutiques doivent être proches les unes des autres
            $points = $products->pluck('vendor')->unique('id')->map(fn ($v) => $v->vendorProfile)->filter()->values();
            $spread = 0.0;
            foreach ($points as $i => $a) {
                foreach ($points->slice($i + 1) as $b) {
                    $spread = max($spread, $this->distance->km($a->latitude, $a->longitude, $b->latitude, $b->longitude) * $rules['road_factor']);
                }
            }
            if ($spread > (float) $rules['group_radius_km']) {
                $reason = 'Ces boutiques sont trop éloignées les unes des autres pour un seul livreur ('.round($spread, 1).' km, maximum '.(float) $rules['group_radius_km'].' km).';
            }
        }

        if ($reason !== null) {
            if ($wanted) {
                throw ValidationException::withMessages(['grouped_delivery' => [$reason]]);
            }

            return [$drafts, ['possible' => false, 'applied' => false, 'reason' => $reason, 'saving' => 0.0, 'shops' => $vendors->count()]];
        }

        // La livraison la plus chère reste entière ; chaque autre boutique est un simple arrêt en chemin
        $lead = $drafts->sortByDesc('delivery')->keys()->first();
        $discount = max(0, min(100, (float) $rules['group_discount_percent']));

        $drafts = $drafts->map(function (array $d, int $i) use ($lead, $discount, $settings, $wanted) {
            if ($i === $lead) {
                $d['groupSaving'] = 0;

                return $d;
            }
            $reduced = (int) round($d['delivery'] * (100 - $discount) / 100);
            $reduced = $d['currency'] === Currency::Cdf ? (int) (round($reduced / 10000) * 10000) : $reduced;
            $saving = $d['delivery'] - $reduced;

            // Sans l'option, les frais restent normaux : l'économie possible est seulement annoncée au client
            $d['groupSaving'] = $saving;
            if ($wanted) {
                $d['delivery'] = $reduced;
                $d['deliveryCommission'] = $this->fx->roundFor(
                    (int) round($reduced * $settings['fees']['delivery_commission_percent'] / 100),
                    $d['currency']
                );
            }

            return $d;
        });

        return [$drafts, ['possible' => true, 'applied' => $wanted, 'reason' => null, 'saving' => 0.0, 'shops' => $vendors->count()]];
    }

    private function assertAvailable(Collection $wanted, Collection $products, Collection $variants): Collection
    {
        $errors = [];
        $lines = collect();
        $seen = [];

        foreach ($wanted as $w) {
            $product = $products->get($w['product_id']);
            $key = $w['product_id'].':'.($w['variant_id'] ?? 0);

            if (isset($seen[$key])) {
                $errors[] = 'Un même article apparaît deux fois dans le panier.';

                continue;
            }
            $seen[$key] = true;

            if (! $product) {
                $errors[] = "Le produit n°{$w['product_id']} n'est plus disponible.";

                continue;
            }

            $hasVariants = $product->variants->where('is_active', true)->isNotEmpty();
            $variant = $w['variant_id'] ? $variants->get($w['variant_id']) : null;

            if ($hasVariants && ! $variant) {
                $errors[] = "Choisissez une option (taille, couleur…) pour « {$product->name} ».";

                continue;
            }

            if ($variant && ((int) $variant->product_id !== (int) $product->id || ! $variant->is_active)) {
                $errors[] = "Cette option de « {$product->name} » n'est plus disponible.";

                continue;
            }

            $stock = $variant ? $variant->stock : $product->stock;
            $name = $product->name.($variant ? ' ('.$variant->label().')' : '');

            if ($stock < $w['quantity']) {
                $errors[] = "Stock insuffisant pour « {$name} » (disponible : {$stock}).";

                continue;
            }

            if (! $product->inSeason()) {
                $errors[] = "« {$product->name} » est hors saison en ce moment.";

                continue;
            }

            if ($product->min_order_qty && $w['quantity'] < $product->min_order_qty) {
                $errors[] = "Commande minimum pour « {$name} » : {$product->min_order_qty}.";

                continue;
            }

            $variant?->setRelation('product', $product);

            $lines->push([
                'product' => $product,
                'variant' => $variant,
                'quantity' => $w['quantity'],
                // Prix de gros à partir du seuil (produits sans variantes)
                'unit' => $variant ? $variant->currentPrice() : $product->priceFor((int) $w['quantity']),
            ]);
        }

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $lines;
    }

    private function distancesByVendor(Collection $products, Address $address, array $delivery): array
    {
        $errors = [];
        $distances = [];
        $multiCity = Cities::multi($this->settings->all());

        foreach ($products->pluck('vendor')->unique('id') as $vendor) {
            $profile = $vendor->vendorProfile;

            if (! $profile) {
                $errors[] = "La boutique « {$vendor->name} » n'a pas encore renseigné sa localisation.";

                continue;
            }

            // Plusieurs villes ouvertes : une boutique ne livre que dans sa ville
            if ($multiCity && Cities::of($profile->city) !== Cities::of($address->city)) {
                $errors[] = "« {$profile->business_name} » est à ".Cities::of($profile->city).' : elle ne livre pas à '.Cities::of($address->city).'.';

                continue;
            }

            $km = round(
                $this->distance->km($profile->latitude, $profile->longitude, $address->latitude, $address->longitude)
                    * $delivery['road_factor'],
                2
            );

            if ($km > $delivery['max_distance_km']) {
                $errors[] = "La boutique « {$profile->business_name} » est trop éloignée de cette adresse ({$km} km, maximum {$delivery['max_distance_km']} km).";

                continue;
            }

            // Zones de livraison choisies par la boutique
            if (($this->settings->all()['features']['work_zones'] ?? true) && ! empty($profile->delivery_communes)) {
                $commune = $address->commune ?? Communes::guessIn($address->city, $address->district, $address->street);
                if ($commune === null) {
                    $errors[] = "« {$profile->business_name} » ne livre que dans certaines communes : indiquez la commune de votre adresse.";

                    continue;
                }
                if (! $profile->deliversTo($commune)) {
                    $errors[] = "« {$profile->business_name} » ne livre pas à {$commune} (communes servies : ".implode(', ', $profile->delivery_communes).').';

                    continue;
                }
            }

            $distances[$vendor->id] = $km;
        }

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $distances;
    }

    private function deliveryFeeCents(Currency $currency, float $km, array $delivery): int
    {
        $fee = $delivery['base_fee'][$currency->value]
             + $delivery['per_km_fee'][$currency->value] * $km;

        $cents = $this->cents($fee);

        return $currency === Currency::Cdf
            ? (int) (round($cents / 10000) * 10000)
            : $cents;
    }

    private function generateOrderNumber(): string
    {
        do {
            $number = 'CMD-'.now()->format('ymd').'-'.strtoupper(Str::random(5));
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    private function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
