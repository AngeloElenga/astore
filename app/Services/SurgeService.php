<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Models\Order;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * Bonus livreurs : heures de pointe (créneaux par jour de la semaine) et pluie (bouton de l'admin), payés par
 * AStore en plus de la part du livreur. Le bonus est affiché AVANT d'accepter la course, fixé au moment où le
 * livreur l'accepte, et versé à la livraison. Un budget par jour et par devise évite les mauvaises surprises.
 */
class SurgeService
{
    public function __construct(private PlatformSettings $settings) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['surge_bonus'] ?? false);
    }

    public function rules(): array
    {
        return $this->settings->all()['surge'];
    }

    public function rainActive(): bool
    {
        $until = $this->rules()['rain_until'] ?? null;

        return $until !== null && Carbon::parse($until)->isFuture();
    }

    /** Bonus en cours : [[libellé, montant en centimes], …] pour une devise. */
    public function active(Currency $currency, ?CarbonInterface $at = null): array
    {
        if (! $this->enabled()) {
            return [];
        }
        $at = ($at ?? now())->copy()->timezone('Africa/Kinshasa');
        $day = (int) $at->format('N');
        $time = $at->format('H:i');
        $rules = $this->rules();
        $out = [];

        foreach ((array) $rules['windows'] as $w) {
            if (in_array($day, array_map('intval', (array) ($w['days'] ?? [])), true) && $time >= ($w['from'] ?? '99') && $time < ($w['to'] ?? '00')) {
                $out[] = [(string) ($w['label'] ?? 'Heure de pointe'), (int) round(((float) ($w['bonus'][$currency->value] ?? 0)) * 100)];
            }
        }
        if ($this->rainActive()) {
            $out[] = ['Pluie', (int) round(((float) ($rules['rain_bonus'][$currency->value] ?? 0)) * 100)];
        }

        return array_values(array_filter($out, fn ($b) => $b[1] > 0));
    }

    /** Déjà engagé aujourd'hui (courses acceptées, non annulées), en centimes. */
    public function spentToday(Currency $currency): int
    {
        $start = now()->timezone('Africa/Kinshasa')->startOfDay()->utc();

        return (int) round(((float) Order::where('currency', $currency->value)->where('driver_bonus', '>', 0)
            ->where('status', '!=', OrderStatus::Annulee->value)
            ->whereHas('delivery', fn ($q) => $q->where('accepted_at', '>=', $start))
            ->sum('driver_bonus')) * 100);
    }

    /** Ce que gagnerait un livreur en plus s'il acceptait maintenant (dans la limite du budget du jour). */
    public function quote(Order $order): array
    {
        $bonuses = $this->active($order->currency);
        if (! $bonuses) {
            return ['amount' => 0.0, 'reason' => null];
        }
        $total = array_sum(array_column($bonuses, 1));
        $budget = (int) round(((float) ($this->rules()['daily_budget'][$order->currency->value] ?? 0)) * 100);
        $left = max(0, $budget - $this->spentToday($order->currency));
        $amount = min($total, $left);

        return ['amount' => $amount / 100, 'reason' => $amount > 0 ? implode(' + ', array_column($bonuses, 0)) : null];
    }

    /** Au moment où le livreur accepte : le bonus est fixé sur la commande (verrou : le budget n'est pas dépassé). */
    public function applyOnClaim(Order $order): void
    {
        if (! $this->enabled()) {
            return;
        }
        Cache::lock('surge-budget-'.$order->currency->value, 10)->block(5, function () use ($order) {
            $q = $this->quote($order);
            if ($q['amount'] > 0) {
                $order->forceFill(['driver_bonus' => $q['amount'], 'driver_bonus_reason' => mb_substr((string) $q['reason'], 0, 80)])->save();
            }
        });
    }

    public function setRain(?int $hours): void
    {
        $this->settings->update(['surge' => ['rain_until' => $hours ? now()->addHours($hours)->toIso8601String() : null]]);
    }

    public function status(): array
    {
        $rules = $this->rules();

        return [
            'enabled' => $this->enabled(),
            'rainActive' => $this->rainActive(),
            'rainUntil' => $this->rainActive() ? $rules['rain_until'] : null,
            'windows' => array_values((array) $rules['windows']),
            'rainBonus' => $rules['rain_bonus'],
            'dailyBudget' => $rules['daily_budget'],
            'activeNow' => collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => array_map(fn ($b) => ['label' => $b[0], 'amount' => $b[1] / 100], $this->active($c))])->all(),
            'spentToday' => collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => $this->spentToday($c) / 100])->all(),
        ];
    }
}
