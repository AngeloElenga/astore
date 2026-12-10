<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Comment la commande arrive chez le client, et ce qu'on fait des objets lourds :
 * - driver : un livreur AStore (par défaut) ; les colis volumineux ont un supplément et un véhicule adapté ;
 * - pickup : le client retire sa commande à la boutique (pas de frais de livraison) ;
 * - vendor : la boutique livre elle-même, à ses frais affichés (meubles, matériaux…).
 * Réservation avec acompte (véhicules…) : le client paie un acompte en ligne, découvre l'objet à la boutique
 * et paie le reste sur place ; la remise se confirme avec son code.
 */
class FulfillmentService
{
    public const DRIVER = 'driver';

    public const PICKUP = 'pickup';

    public const VENDOR = 'vendor';

    public const SIZES = ['standard' => 'Standard', 'bulky' => 'Volumineux', 'xl' => 'Très volumineux'];

    public const VEHICLES = ['velo' => 'vélo', 'moto' => 'moto', 'tricycle' => 'tricycle', 'voiture' => 'voiture', 'camionnette' => 'camionnette'];

    public function __construct(private PlatformSettings $settings) {}

    private function feature(string $name): bool
    {
        return (bool) ($this->settings->all()['features'][$name] ?? false);
    }

    public function heavyOn(): bool
    {
        return $this->feature('heavy_items');
    }

    // ─── Taille des colis ──────────────────────────────────────

    /** Taille d'une commande : celle de son plus gros article. */
    public function sizeOf(iterable $products): string
    {
        if (! $this->heavyOn()) {
            return 'standard';
        }
        $rank = array_flip(array_keys(self::SIZES));
        $size = 'standard';
        foreach ($products as $p) {
            $s = isset(self::SIZES[$p->size_class ?? '']) ? $p->size_class : 'standard';
            if ($rank[$s] > $rank[$size]) {
                $size = $s;
            }
        }

        return $size;
    }

    /** Supplément de livraison d'un colis volumineux, en centimes de la devise. */
    public function surchargeCents(string $size, Currency $currency): int
    {
        if ($size === 'standard') {
            return 0;
        }
        $amount = (float) ($this->settings->all()['delivery']['size_classes'][$size]['surcharge'][$currency->value] ?? 0);

        return $this->round((int) round($amount * 100), $currency);
    }

    /** @return list<string>|null véhicules acceptés (null : tous) */
    public function vehiclesFor(string $size): ?array
    {
        if ($size === 'standard' || ! $this->heavyOn()) {
            return null;
        }

        return array_values((array) ($this->settings->all()['delivery']['size_classes'][$size]['vehicles'] ?? []));
    }

    public function canCarry(?DriverProfile $profile, string $size): bool
    {
        $vehicles = $this->vehiclesFor($size);

        return $vehicles === null || in_array($profile?->vehicle_type?->value, $vehicles, true);
    }

    public function vehiclesLabel(string $size): string
    {
        return implode(', ', array_map(fn ($v) => self::VEHICLES[$v] ?? $v, $this->vehiclesFor($size) ?? []));
    }

    // ─── Modes de remise ───────────────────────────────────────

    /** @return list<string> */
    public function modesFor(?VendorProfile $profile): array
    {
        $modes = [self::DRIVER];
        if ($profile && $this->feature('store_pickup') && $profile->offers_pickup) {
            $modes[] = self::PICKUP;
        }
        if ($profile && $this->feature('vendor_delivery') && $profile->offers_own_delivery) {
            $modes[] = self::VENDOR;
        }

        return $modes;
    }

    /**
     * Mode choisi par le client pour chaque boutique du panier (par défaut : un livreur AStore).
     *
     * @param  array<int|string, string>  $requested  [vendorId => mode]
     * @return array<int, string>
     */
    public function resolve(Collection $products, array $requested, bool $deposit, bool $gift): array
    {
        $modes = [];
        $errors = [];
        foreach ($products->pluck('vendor')->unique('id') as $vendor) {
            $profile = $vendor->vendorProfile;
            $mode = $deposit ? self::PICKUP : (string) ($requested[$vendor->id] ?? $requested[(string) $vendor->id] ?? self::DRIVER);
            $shop = $profile?->business_name ?? $vendor->name;

            if ($gift && $mode !== self::DRIVER) {
                $errors[] = 'Un cadeau de liste d’envies est livré par un livreur AStore.';
            } elseif (! $deposit && ! in_array($mode, $this->modesFor($profile), true)) {
                $errors[] = $mode === self::PICKUP
                    ? "« {$shop} » ne propose pas le retrait en boutique."
                    : "« {$shop} » ne livre pas elle-même : choisissez un livreur AStore.";
            }
            $modes[$vendor->id] = $mode;
        }
        if ($errors) {
            throw ValidationException::withMessages(['fulfillment' => array_values(array_unique($errors))]);
        }

        return $modes;
    }

    /** Frais de livraison de la boutique quand elle livre elle-même, en centimes. */
    public function vendorFeeCents(VendorProfile $profile, Currency $currency): int
    {
        return $this->round((int) round(((float) ($profile->own_delivery_fee[$currency->value] ?? 0)) * 100), $currency);
    }

    // ─── Réservation avec acompte ──────────────────────────────

    public function depositOn(): bool
    {
        return $this->feature('deposit_booking');
    }

    public function isDepositProduct(Product $product): bool
    {
        return $this->depositOn() && (int) $product->deposit_percent > 0;
    }

    /**
     * Un véhicule (ou tout article à acompte) se réserve seul : une seule ligne, sans code promo,
     * sans prix négocié ni achat groupé, payée en ligne.
     */
    public function assertDepositAlone(Collection $lines, Collection $wanted, ?string $promoCode): bool
    {
        $deposit = $lines->contains(fn (array $l) => $this->isDepositProduct($l['product']));
        if (! $deposit) {
            return false;
        }
        $fail = fn (string $m) => throw ValidationException::withMessages(['items' => [$m]]);
        if ($lines->count() !== 1) {
            $fail('Une réservation avec acompte se fait seule : commandez vos autres articles à part.');
        }
        $w = $wanted->first();
        if (filled($promoCode) || $w['offer_id'] || $w['group_buy'] || $w['wishlist_item_id']) {
            $fail('Une réservation avec acompte ne se combine pas avec un code promo, un prix négocié, un achat groupé ou une liste d’envies.');
        }

        return true;
    }

    /** Acompte arrondi (1 $ ou 100 FC), au moins une unité, jamais plus que le prix. */
    public function depositCents(int $fullCents, int $percent, Currency $currency): int
    {
        $step = $currency === Currency::Cdf ? 10000 : 100;
        $raw = (int) round($fullCents * max(1, min(90, $percent)) / 100);

        return min($fullCents, max($step, (int) (ceil($raw / $step) * $step)));
    }

    // ─── Remise à la boutique ou par la boutique ───────────────

    /** Livraison par la boutique : elle part livrer (la commande passe « en livraison »). */
    public function ship(Order $order, User $actor, OrderWorkflow $workflow): Order
    {
        abort_unless($order->fulfillment === self::VENDOR, 409, 'Cette commande est livrée par un livreur AStore.');
        abort_unless($order->status === OrderStatus::Prete, 409, 'Marquez d’abord la commande comme prête.');

        return $workflow->transition($order, OrderStatus::EnLivraison, $actor, null, 'La boutique part livrer elle-même.');
    }

    /** Remise en main propre : le client donne son code, la commande est terminée et l'argent réparti. */
    public function handover(Order $order, User $actor, string $code, OrderWorkflow $workflow, SettlementService $settlement): Order
    {
        return DB::transaction(function () use ($order, $actor, $code, $workflow, $settlement) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            abort_if($order->fulfillment === self::DRIVER, 409, 'Cette commande est remise par le livreur AStore.');
            $expected = $order->fulfillment === self::PICKUP ? OrderStatus::Prete : OrderStatus::EnLivraison;
            abort_unless($order->status === $expected, 409, $order->fulfillment === self::PICKUP
                ? 'Marquez d’abord la commande comme prête à retirer.'
                : 'Indiquez d’abord que vous partez livrer.');

            if (! hash_equals((string) $order->delivery_code, trim($code))) {
                throw ValidationException::withMessages(['code' => ['Code incorrect : demandez au client le code affiché sur sa commande.']]);
            }

            $order = $workflow->transition($order, OrderStatus::Livree, $actor, null,
                $order->fulfillment === self::PICKUP ? 'Retirée à la boutique.' : 'Livrée par la boutique.');
            $order->forceFill(['handed_over_at' => now()])->save();
            $settlement->settle($order);

            return $order->refresh();
        });
    }

    private function round(int $cents, Currency $currency): int
    {
        return $currency === Currency::Cdf ? (int) (round($cents / 10000) * 10000) : $cents;
    }
}
