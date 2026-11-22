<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\PromoCode;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PromoCodeService
{
    public function __construct(private ExchangeRateService $fx) {}

    /** Retrouve un code utilisable par ce client (verrouillé pour éviter de dépasser la limite). */
    public function usable(string $input, User $client, array $settings): PromoCode
    {
        $fail = fn (string $msg) => ValidationException::withMessages(['promo_code' => [$msg]]);

        $promo = PromoCode::where('code', Str::upper(trim($input)))->lockForUpdate()->first();

        // Bon personnel (parrainage) : seulement pour son titulaire, sous l'interrupteur « Parrainage »
        if ($promo?->isPersonal()) {
            if (! ($settings['features']['referral'] ?? false) || (int) $promo->user_id !== (int) $client->id) {
                throw $fail('Ce code promo n’existe pas ou n’est plus actif.');
            }
        } elseif (! ($settings['features']['promo_codes'] ?? false)) {
            throw $fail("Les codes promo ne sont pas encore disponibles.");
        }

        if (! $promo || ! $promo->is_active) {
            throw $fail('Ce code promo n’existe pas ou n’est plus actif.');
        }
        if ($promo->starts_at && $promo->starts_at->isFuture()) {
            throw $fail('Ce code sera valable à partir du ' . $promo->starts_at->format('d/m/Y') . '.');
        }
        if ($promo->ends_at && $promo->ends_at->isPast()) {
            throw $fail('Ce code a expiré.');
        }

        $uses = fn ($query) => $query->where('status', '!=', OrderStatus::Annulee->value)->distinct()->count('checkout_id');

        if ($promo->max_uses !== null && $uses(Order::where('promo_code_id', $promo->id)) >= $promo->max_uses) {
            throw $fail('Ce code a atteint son nombre maximum d’utilisations.');
        }
        if ($uses(Order::where('promo_code_id', $promo->id)->where('client_id', $client->id)) >= $promo->max_uses_per_client) {
            throw $fail('Vous avez déjà utilisé ce code.');
        }
        // « Première commande » : vérifiée sur le compte ET sur le numéro de téléphone (pas de nouveau compte pour réutiliser le code)
        if ($promo->first_order_only
            && Order::where('status', '!=', OrderStatus::Annulee->value)
                ->where(fn ($q) => $q->where('client_id', $client->id)
                    ->when($client->phone, fn ($w) => $w->orWhereHas('client', fn ($c) => $c->where('phone', $client->phone))))
                ->exists()) {
            throw $fail('Ce code est réservé à une première commande.');
        }

        return $promo;
    }

    /**
     * Calcule la remise de chaque commande (dans sa devise), et qui la paie.
     * Ajoute à chaque brouillon : discountQ, fundedBy, promoId.
     */
    public function apply(PromoCode $promo, Collection $drafts): Collection
    {
        // Bon qui existe dans les deux devises : il prend celle de la plus grosse partie du panier
        if ($promo->amounts) {
            $rate     = (float) ($this->fx->current()?->rate ?? 2800);
            $currency = $drafts->groupBy(fn (array $d) => $d['currency']->value ?? $d['currency'])
                ->map(fn ($group, $cur) => $group->sum('subtotal') / ($cur === 'CDF' ? max($rate, 1) : 1))   // comparé en dollars
                ->sortDesc()->keys()->first();
            if ($currency && (float) ($promo->amounts[$currency] ?? 0) > 0) {
                $promo->currency     = $currency;
                $promo->value        = (float) $promo->amounts[$currency];
                $promo->min_subtotal = (float) ($promo->min_amounts[$currency] ?? 0);
            }
        }

        $eligible = $drafts->filter(fn (array $d) => $d['currency'] === $promo->currency
            && ($promo->isPlatform() || (int) $d['vendorId'] === (int) $promo->vendor_id));

        $where = $promo->isPlatform() ? '' : ' de cette boutique';
        $label = $promo->currency->value === 'CDF' ? 'en francs' : 'en dollars';

        if ($eligible->isEmpty()) {
            throw ValidationException::withMessages(['promo_code' => ["Ce code s’applique aux articles {$label}{$where}, absents de votre panier."]]);
        }

        $base = (int) $eligible->sum('subtotal');
        $min  = $this->cents($promo->min_subtotal ?? 0);

        if ($base < $min) {
            throw ValidationException::withMessages(['promo_code' => [
                'Ce code s’applique à partir de ' . number_format($min / 100, 2, ',', ' ') . " {$promo->currency->value} d’articles{$where}.",
            ]]);
        }

        $total = $promo->type === 'percent'
            ? (int) round($base * (float) $promo->value / 100)
            : $this->cents($promo->value);

        if ($promo->type === 'percent' && $promo->max_discount !== null) {
            $total = min($total, $this->cents($promo->max_discount));
        }

        $step  = $this->fx->step($promo->currency);
        $total = min(intdiv($total, $step) * $step, $base);   // arrondi vers le bas, jamais plus que les articles

        $shares = $this->allocate($total, $eligible->pluck('subtotal', null)->all(), $step);
        $keys   = $eligible->keys()->values();

        return $drafts->map(function (array $d, $key) use ($keys, $shares, $promo) {
            $index = $keys->search($key);

            $d['discountQ'] = $index === false ? 0 : $shares[$index];
            $d['fundedBy']  = $d['discountQ'] > 0 ? ($promo->isPlatform() ? 'platform' : 'vendor') : null;
            $d['promoId']   = $promo->id;

            return $d;
        });
    }

    /** Répartit la remise proportionnellement aux articles de chaque commande, sans perdre un centime. */
    private function allocate(int $total, array $weights, int $step): array
    {
        $weights = array_values($weights);
        $units   = intdiv($total, $step);
        $sum     = array_sum($weights);
        $shares  = array_map(fn ($w) => $sum > 0 ? intdiv($units * $w, $sum) : 0, $weights);

        for ($i = 0, $left = $units - array_sum($shares); $left > 0; $i = ($i + 1) % count($shares), $left--) {
            $shares[$i]++;
        }

        return array_map(fn ($u) => $u * $step, $shares);
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}