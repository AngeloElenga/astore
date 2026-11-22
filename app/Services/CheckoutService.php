<?php

namespace App\Services;

use App\Enums\CheckoutStatus;
use App\Enums\Currency;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Models\Address;
use App\Models\Checkout;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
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
    ) {}

    /**
     * Valide un panier : crée le panier à payer et ses commandes (non payées), réserve le stock.
     *
     * @param array<int, array{product_id:int, quantity:int}> $items
     */
    public function place(
        User $client,
        Address $address,
        array $items,
        PaymentMethod $method,
        Currency $payIn,
        ?string $notes = null,
        ?string $promoCode = null,
    ): Checkout {
        if ($address->latitude === null || $address->longitude === null) {
            throw ValidationException::withMessages([
                'address_id' => ["Cette adresse n'a pas de position GPS. Placez-la sur la carte pour calculer la livraison."],
            ]);
        }

        $settings = $this->settings->all();

        return DB::transaction(function () use ($client, $address, $items, $method, $payIn, $notes, $settings, $promoCode) {
            // Une ligne = un produit, ou un produit dans une variante (taille M rouge…)
            $wanted = collect($items)->map(fn (array $i) => [
                'product_id' => (int) $i['product_id'],
                'variant_id' => isset($i['variant_id']) ? (int) $i['variant_id'] : null,
                'quantity'   => (int) $i['quantity'],
                'offer_id'   => isset($i['offer_id']) ? (int) $i['offer_id'] : null,
            ]);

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

            $distances = $this->distancesByVendor($products, $address, $settings['delivery']);

            // Un brouillon par vendeur + devise, avec les montants dans la devise des produits
            $drafts = $lines
                ->groupBy(fn (array $l) => $l['product']->vendor_id . '|' . $l['product']->currency->value)
                ->map(fn (Collection $group) => $this->draft($group, $distances, $settings))
                ->values();

            // Le taux n'est nécessaire que si une commande n'est pas dans la devise de paiement
            $needsRate = $drafts->contains(fn (array $d) => $d['currency'] !== $payIn);
            $rate      = $needsRate ? $this->fx->usable($settings['fx']) : null;
            $rateValue = $rate ? (float) $rate->rate : 0.0;
            $margin    = $needsRate ? (float) $settings['fx']['margin_percent'] : 0.0;

            // Montants à payer, dans la devise de paiement
            $drafts = $drafts->map(function (array $d) use ($payIn, $rateValue, $margin) {
                $d['subP'] = $this->toPayCurrency($d['subtotal'], $d['currency'], $payIn, $rateValue, $margin);
                $d['delP'] = $this->toPayCurrency($d['delivery'], $d['currency'], $payIn, $rateValue, $margin);

                return $d;
            });

        // Code promo : remise dans la devise de chaque commande, puis dans la devise de paiement
            $promo = filled($promoCode) ? $this->promos->usable($promoCode, $client, $settings) : null;

            if ($promo) {
                $drafts = $this->promos->apply($promo, $drafts);
            }

            $drafts = $drafts->map(function (array $d) use ($payIn, $rateValue, $margin, $settings) {
                $d['discountQ'] ??= 0;
                $d['fundedBy']  ??= null;
                $d['promoId']   ??= null;
                $d['discP'] = $d['discountQ'] > 0
                    ? min($this->toPayCurrency($d['discountQ'], $d['currency'], $payIn, $rateValue, $margin), $d['subP'])
                    : 0;

                // Code boutique : la commission AStore porte sur le prix remisé
                if ($d['fundedBy'] === 'vendor') {
                    $d['commission'] = (int) round(($d['subtotal'] - $d['discountQ']) * $settings['fees']['vendor_percent'] / 100);
                }

                return $d;
            });

            $basketDiscount = (int) $drafts->sum('discP');

            // Frais de service du client : UNE fois par panier, répartis entre les commandes
            $basketSubtotal = (int) $drafts->sum('subP');
            $basketDelivery = (int) $drafts->sum('delP');
            $clientFee      = $this->clientFee($basketSubtotal, $payIn, $settings['fees']);
            $shares         = $this->allocate($clientFee, $drafts->pluck('subP')->all(), $payIn);

            $drafts = $drafts->map(function (array $d, int $i) use ($shares) {
                $d['feeP']    = $shares[$i];
                $d['chargeP'] = $d['subP'] + $d['delP'] + $d['feeP'] - $d['discP'];

                return $d;
            });

            $this->assertCashAllowed($client, $method, $payIn, $drafts, $settings['cash']);

            $isCash = $method === PaymentMethod::Cash;
                $checkout = Checkout::create([
                'client_id'         => $client->id,
                'payment_method'    => $method,
                'payment_currency'  => $payIn,
                'exchange_rate'     => $rate?->rate,
                'fx_margin_percent' => $margin,
                'subtotal'          => $this->money($basketSubtotal),
                'delivery_fee'      => $this->money($basketDelivery),
                'client_fee'        => $this->money($clientFee),
                'promo_code_id'     => $promo?->id,                                                              // ← ajouté
                'discount_amount'   => $this->money($basketDiscount),                                            // ← ajouté
                'total'             => $this->money($basketSubtotal + $basketDelivery + $clientFee - $basketDiscount), // ← remplacé
                'status'            => $isCash ? CheckoutStatus::CashDue : CheckoutStatus::PendingPayment,
                'expires_at'        => $isCash ? null : now()->addMinutes((int) $settings['payment']['pending_minutes']),
            ]);

            $orders = [];

            foreach ($drafts as $d) {
                $orders[] = $this->createOrder($checkout, $client, $address, $d, $payIn, $needsRate ? $rateValue : null, $isCash, $notes);
            }

            // Garde-fou : le panier doit valoir exactement la somme de ses commandes
            $ordersTotal = (int) collect($orders)->sum(fn (Order $o) => $this->cents($o->charge_amount));
            if ($ordersTotal !== $this->cents($checkout->total)) {
                throw new \RuntimeException("Total du panier incohérent ({$checkout->total} contre " . $this->money($ordersTotal) . ').');
            }

            // Une commande en espèces est tout de suite actionnable : le vendeur est prévenu sans attendre un paiement
            if ($isCash) {
                foreach ($orders as $order) {
                    $this->notifier->newOrder($order->load('vendor'));
                }
            }

            return $checkout->load(['orders.items', 'orders.vendor:id,name,rating_average,rating_count', 'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city', 'payments']);
        });
    }

    private function draft(Collection $group, array $distances, array $settings): array
    {
        $first    = $group->first()['product'];
        $currency = $first->currency;

        $subtotal   = (int) $group->sum(fn (array $l) => $this->cents($l['unit']) * $l['quantity']);
        $delivery   = $this->deliveryFeeCents($currency, $distances[$first->vendor_id], $settings['delivery']);
        $commission = (int) round($subtotal * $settings['fees']['vendor_percent'] / 100);
        $deliveryCommission = $this->fx->roundFor(
            (int) round($delivery * $settings['fees']['delivery_commision_percent'] / 100),
            $currency
        );
        
        return [
            'group'      => $group,
            'vendorId'   => $first->vendor_id,
            'currency'   => $currency,
            'km'         => $distances[$first->vendor_id],
            'subtotal'   => $subtotal,
            'delivery'   => $delivery,
            'commission' => $commission,
            'deliveryCommission' => $deliveryCommission,
        ];
    }

    private function createOrder(
        Checkout $checkout,
        User $client,
        Address $address,
        array $d,
        Currency $payIn,
        ?float $rate,
        bool $isCash,
        ?string $notes,
    ): Order {
        $crossCurrency = $d['currency'] !== $payIn;

        // Part des frais client, ramenée dans la devise de la commande (à titre indicatif)
        $feeQ = $this->fx->roundFor(
            $this->fx->convertCents($d['feeP'], $payIn, $d['currency'], $rate ?? 0.0),
            $d['currency']
        );

        $profile = $d['group']->first()['product']->vendor->vendorProfile;

        $order = Order::create([
            'order_number'         => $this->generateOrderNumber(),
            'checkout_id'          => $checkout->id,
            'client_id'            => $client->id,
            'vendor_id'            => $d['vendorId'],
            'status'               => OrderStatus::EnAttente,
            'payment_status'       => $isCash ? OrderPaymentStatus::CashDue : OrderPaymentStatus::Unpaid,
            'currency'             => $d['currency'],
            'payment_currency'     => $payIn,
            'fx_rate'              => $crossCurrency ? $rate : null,
            'subtotal'             => $this->money($d['subtotal']),
            'delivery_fee'         => $this->money($d['delivery']),
            'service_fee'          => $this->money($feeQ),
            'commission_amount'    => $this->money($d['commission']),
            'delivery_commission_amount' => $this->money($d['deliveryCommission']),
            'promo_code_id'        => $d['promoId'],
            'discount_amount'      => $this->money($d['discountQ']),
            'discount_funded_by'   => $d['fundedBy'],
            'total'                => $this->money($d['subtotal'] + $d['delivery'] + $feeQ - $d['discountQ']),
            'charge_amount'        => $this->money($d['chargeP']),
            'delivery_street'      => $address->street,
            'delivery_district'    => $address->district,
            'delivery_city'        => $address->city,
            'delivery_postal_code' => $address->postal_code,
            'delivery_country'     => $address->country ?? 'RDC',
            'delivery_latitude'    => $address->latitude,
            'delivery_longitude'   => $address->longitude,
            'distance_km'          => $d['km'],
            'pickup_latitude'      => $profile->latitude,
            'pickup_longitude'     => $profile->longitude,
            'notes'                => $notes,
            'delivery_code'        => str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
            'pickup_code' => str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT),
        ]);

        $order->statusHistory()->create([
            'status'  => OrderStatus::EnAttente,
            'user_id' => $client->id,
        ]);

        foreach ($d['group'] as $line) {
            /** @var Product $product */
            $product  = $line['product'];
            $variant  = $line['variant'];
            $quantity = $line['quantity'];

            $order->items()->create([
                'product_id'    => $product->id,
                'variant_id'    => $variant?->id,
                'product_name'  => $product->name,
                'variant_label' => $variant?->label(),
                'unit_price'    => $line['unit'],
                'price_offer_id' => ($line['offer'] ?? null)?->id,
                'quantity'      => $quantity,
                'total'         => $this->money($this->cents($line['unit']) * $quantity),
            ]);

            // Réservation : le stock est retiré tout de suite, et remis si le paiement n'aboutit pas
            $variant?->decrement('stock', $quantity);
            $product->decrement('stock', $quantity);

            if ($product->stock <= 5) {
                $this->notifier->lowStock($product);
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
        $minimum   = $this->cents($fees['client_minimum'][$payIn->value]);

        return $this->fx->roundFor(max($byPercent, $minimum), $payIn);
    }

    /** Répartit un montant proportionnellement aux poids, sans perdre un centime. */
    private function allocate(int $total, array $weights, Currency $currency): array
    {
        $step  = $this->fx->step($currency);
        $units = intdiv($total, $step);
        $sum   = array_sum($weights);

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

        $max   = (float) $cash['max_per_order'][$payIn->value];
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

        $offers = \App\Models\PriceOffer::whereIn('id', $ids)->where('client_id', $client->id)->lockForUpdate()->get()->keyBy('id');
        $errors = [];

        $lines = $lines->values()->map(function (array $line, int $i) use ($wanted, $offers, &$errors) {
            $offerId = $wanted->values()[$i]['offer_id'] ?? null;
            if (! $offerId) {
                return $line + ['offer' => null];
            }

            $offer = $offers->get($offerId);
            $name  = $line['product']->name;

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
            $line['unit']  = (string) min((float) $offer->agreed_price, (float) $line['unit']);
            $line['offer'] = $offer;

            return $line;
        });

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $lines;
    }

    private function assertAvailable(Collection $wanted, Collection $products, Collection $variants): Collection
    {
        $errors = [];
        $lines  = collect();
        $seen   = [];

        foreach ($wanted as $w) {
            $product = $products->get($w['product_id']);
            $key     = $w['product_id'] . ':' . ($w['variant_id'] ?? 0);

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
            $variant     = $w['variant_id'] ? $variants->get($w['variant_id']) : null;

            if ($hasVariants && ! $variant) {
                $errors[] = "Choisissez une option (taille, couleur…) pour « {$product->name} ».";
                continue;
            }

            if ($variant && ((int) $variant->product_id !== (int) $product->id || ! $variant->is_active)) {
                $errors[] = "Cette option de « {$product->name} » n'est plus disponible.";
                continue;
            }

            $stock = $variant ? $variant->stock : $product->stock;
            $name  = $product->name . ($variant ? ' (' . $variant->label() . ')' : '');

            if ($stock < $w['quantity']) {
                $errors[] = "Stock insuffisant pour « {$name} » (disponible : {$stock}).";
                continue;
            }

            $variant?->setRelation('product', $product);

            $lines->push([
                'product'  => $product,
                'variant'  => $variant,
                'quantity' => $w['quantity'],
                'unit'     => $variant ? $variant->currentPrice() : $product->currentPrice(),
            ]);
        }

        if ($errors) {
            throw ValidationException::withMessages(['items' => $errors]);
        }

        return $lines;
    }

    private function distancesByVendor(Collection $products, Address $address, array $delivery): array
    {
        $errors    = [];
        $distances = [];

        foreach ($products->pluck('vendor')->unique('id') as $vendor) {
            $profile = $vendor->vendorProfile;

            if (! $profile) {
                $errors[] = "La boutique « {$vendor->name} » n'a pas encore renseigné sa localisation.";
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
            $number = 'CMD-' . now()->format('ymd') . '-' . strtoupper(Str::random(5));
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