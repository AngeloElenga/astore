<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\LoyaltyEntry;
use App\Models\Order;
use App\Models\PromoCode;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Programme de fidélité : des points sur chaque commande LIVRÉE (jamais sur une commande annulée), calculés
 * sur le montant des articles payé par le client. Les points s'échangent contre un bon d'achat personnel
 * (code promo financé par AStore), utilisable sur une prochaine commande.
 */
class LoyaltyService
{
    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['loyalty'] ?? false);
    }

    public function rules(): array
    {
        return $this->settings->all()['loyalty'];
    }

    public function balance(int $userId): int
    {
        return (int) LoyaltyEntry::where('user_id', $userId)->sum('points');
    }

    /** Points d'une commande : montant des articles après remise, dans sa devise. */
    public function pointsFor(Order $order): int
    {
        $rate = (float) ($this->rules()['points_per'][$order->currency->value] ?? 0);
        $amount = max(0, (float) $order->subtotal - (float) ($order->discount_amount ?? 0));

        return (int) floor($amount * $rate);
    }

    /** Commande livrée : les points sont crédités (une seule fois). */
    public function orderDelivered(Order $order): void
    {
        if (! $this->enabled() || ! $order->client_id || $order->status !== OrderStatus::Livree) {
            return;
        }
        $points = $this->pointsFor($order);
        if ($points <= 0 || LoyaltyEntry::where('order_id', $order->id)->where('kind', 'earned')->exists()) {
            return;
        }

        LoyaltyEntry::create(['user_id' => $order->client_id, 'points' => $points, 'kind' => 'earned', 'order_id' => $order->id,
            'note' => "Commande {$order->order_number}"]);

        $balance = $this->balance($order->client_id);
        $min = (int) $this->rules()['min_redeem'];
        $this->notifier->notify($order->client, 'loyalty.earned', "+{$points} points de fidélité",
            "Merci pour votre commande {$order->order_number} ! Vous avez maintenant {$balance} points."
                .($balance >= $min ? ' Vous pouvez les échanger contre un bon d’achat.' : ' Encore '.($min - $balance).' points pour un bon d’achat.'),
            ['orderId' => $order->id, 'loyalty' => true]);
    }

    /** Commande remboursée après livraison (litige) : les points sont repris. */
    public function orderRefunded(Order $order): void
    {
        $earned = LoyaltyEntry::where('order_id', $order->id)->where('kind', 'earned')->value('points');
        if (! $earned || LoyaltyEntry::where('order_id', $order->id)->where('kind', 'reversed')->exists()) {
            return;
        }
        LoyaltyEntry::create(['user_id' => $order->client_id, 'points' => -$earned, 'kind' => 'reversed', 'order_id' => $order->id,
            'note' => "Commande {$order->order_number} remboursée"]);
    }

    /** Échange de points contre un bon d'achat (code personnel, valable sur une commande). */
    public function redeem(User $client, int $points): PromoCode
    {
        abort_unless($this->enabled(), 422, 'Le programme de fidélité n’est pas ouvert.');
        $rules = $this->rules();
        $min = (int) $rules['min_redeem'];
        abort_if($points < $min, 422, "Il faut au moins {$min} points pour un bon d’achat.");

        return DB::transaction(function () use ($client, $points, $rules) {
            User::whereKey($client->id)->lockForUpdate()->first();   // deux échanges simultanés ne dépensent pas deux fois
            abort_if($this->balance($client->id) < $points, 422, 'Vous n’avez pas assez de points.');

            $usd = round($points * (float) $rules['point_value']['USD'], 2);
            $cdf = round($points * (float) $rules['point_value']['CDF'] / 100) * 100;

            do {
                $code = 'FID-'.Str::upper(Str::random(6));
            } while (PromoCode::where('code', $code)->exists());

            $promo = PromoCode::create([
                'code' => $code, 'vendor_id' => null, 'user_id' => $client->id, 'type' => 'fixed',
                'value' => $usd, 'amounts' => ['USD' => $usd, 'CDF' => $cdf], 'currency' => 'USD',
                'min_subtotal' => (float) $rules['min_order']['USD'],
                'min_amounts' => ['USD' => (float) $rules['min_order']['USD'], 'CDF' => (float) $rules['min_order']['CDF']],
                'ends_at' => now()->addDays((int) $rules['voucher_days']),
                'max_uses' => 1, 'max_uses_per_client' => 1, 'first_order_only' => false,
                'is_active' => true, 'created_by' => $client->id,
            ]);

            LoyaltyEntry::create(['user_id' => $client->id, 'points' => -$points, 'kind' => 'redeemed', 'promo_code_id' => $promo->id,
                'note' => "Bon {$code}"]);

            return $promo;
        });
    }

    public function summary(User $client): array
    {
        $rules = $this->rules();

        return [
            'enabled' => $this->enabled(),
            'balance' => $this->balance($client->id),
            'minRedeem' => (int) $rules['min_redeem'],
            'pointValue' => $rules['point_value'],
            'pointsPer' => $rules['points_per'],
            'minOrder' => $rules['min_order'],
            'voucherDays' => (int) $rules['voucher_days'],
            'history' => LoyaltyEntry::where('user_id', $client->id)->latest('id')->limit(30)->get()
                ->map(fn (LoyaltyEntry $e) => ['points' => $e->points, 'kind' => $e->kind, 'note' => $e->note, 'createdAt' => $e->created_at?->toIso8601String()])->all(),
        ];
    }
}
