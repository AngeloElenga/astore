<?php

namespace App\Support;

use App\Enums\Currency;
use App\Models\User;
use App\Services\ExchangeRateService;

/** Plafond d'argent par opération pour un sous-admin (au-delà : le Super Admin doit le faire). */
class AdminLimits
{
    public static function assertCanMove(User $admin, float $amount, Currency $currency): void
    {
        if ($admin->isSuperAdmin() || $admin->admin_refund_limit === null) {
            return;
        }

        $usd = $currency === Currency::Usd
            ? abs($amount)
            : abs($amount) / max(1.0, (float) (app(ExchangeRateService::class)->current()?->rate ?? 2800));

        $limit = (float) $admin->admin_refund_limit;

        abort_if($usd > $limit + 0.001, 403, 'Montant au-delà de votre plafond (' . number_format($limit, 2, ',', ' ') . ' $ par opération) : demandez au Super Admin.');
    }
}
