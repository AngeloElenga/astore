<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StatsRequest;
use App\Services\StatsService;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    public function admin(StatsRequest $request, StatsService $stats)
    {
        return response()->json($stats->admin($request->from(), $request->to()));
    }

    public function vendor(StatsRequest $request, StatsService $stats)
    {
        return response()->json($stats->vendor($request->user(), $request->from(), $request->to()));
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
