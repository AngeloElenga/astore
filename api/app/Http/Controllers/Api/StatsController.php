<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Http\Controllers\Controller;
use App\Http\Requests\StatsRequest;
use App\Services\StatsService;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    public function admin(StatsRequest $request, StatsService $stats)
    {
        // Courbe du tableau de bord : 7, 14, 30 ou 90 derniers jours
        $days = in_array((int) $request->query('days'), [7, 14, 30, 90], true) ? (int) $request->query('days') : 14;

        return response()->json($stats->admin($request->from(), $request->to(), $days));
    }

    public function vendor(StatsRequest $request, StatsService $stats)
    {
        return response()->json($stats->vendor($request->user(), $request->from(), $request->to()));
    }

    public function vendorSales(Request $request, StatsService $stats)
    {
        $data = $request->validate([
            'days' => ['nullable', 'integer', 'in:7,30,90,365'],
            'currency' => ['nullable', 'in:USD,CDF'],
        ]);

        return response()->json($stats->vendorSales(
            $request->user(),
            (int) ($data['days'] ?? 30),
            Currency::from($data['currency'] ?? 'USD'),
        ));
    }

    public function driver(StatsRequest $request, StatsService $stats)
    {
        return response()->json($stats->driver($request->user(), $request->from(), $request->to()));
    }

    public function client(Request $request, StatsService $stats)
    {
        return response()->json($stats->client($request->user()));
    }
}
