<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ExchangeRateService;
use App\Services\PlatformSettings;

class ExchangeRateController extends Controller
{
    public function current(ExchangeRateService $fx, PlatformSettings $settings)
    {
        $rate = $fx->current();

        abort_unless($rate, 404, "Aucun taux de change n'est défini.");

        $maxAge = (int) $settings->all()['fx']['max_age_hours'];

        return response()->json([
            'usdToCdf'  => (float) $rate->rate,
            'updatedAt' => $rate->created_at->toIso8601String(),
            'isStale'   => $rate->created_at->lt(now()->subHours($maxAge)),
            // Marge appliquée aux paiements dans l'autre devise : les prix « ≈ » affichés l'incluent
            'marginPercent' => (float) $settings->all()['fx']['margin_percent'],
            'source'    => $rate->source,
        ]);
    }
}
