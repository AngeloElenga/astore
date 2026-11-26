<?php

namespace App\Services;

use App\Enums\Currency;
use App\Models\ExchangeRate;

class ExchangeRateService
{
    public function current(): ?ExchangeRate
    {
        return ExchangeRate::latest('id')->first();
    }

    /** Le taux actuel, ou une erreur s'il n'existe pas ou n'est plus à jour. */
    public function usable(array $fx): ExchangeRate
    {
        $rate = $this->current();

        abort_if(! $rate, 409, "Aucun taux de change n'est défini.");
        abort_if(
            $rate->created_at->lt(now()->subHours((int) $fx['max_age_hours'])),
            409,
            "Le taux de change n'est pas à jour."
        );

        return $rate;
    }

    /**
     * Convertit un montant en centimes. $rate = FC pour 1 USD.
     * La marge est payée par le client sur toute conversion.
     */
    public function convertCents(int $cents, Currency $from, Currency $to, float $rate, float $marginPercent = 0.0): int
    {
        if ($from === $to) {
            return $cents;
        }

        $converted = $from === Currency::Usd ? $cents * $rate : $cents / $rate;

        return (int) round($converted * (1 + $marginPercent / 100));
    }

    /** Plus petite unité utile : 1 centime en USD, 1 FC (100 centimes) en CDF. */
    public function step(Currency $currency): int
    {
        return $currency === Currency::Cdf ? 100 : 1;
    }

    public function roundFor(int $cents, Currency $currency): int
    {
        $step = $this->step($currency);

        return (int) (round($cents / $step) * $step);
    }
}
