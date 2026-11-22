<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\SystemHealth;

class SystemHealthController extends Controller
{
    public function __invoke(SystemHealth $health)
    {
        $checks = $health->checks();

        return response()->json(['checks' => $checks, 'summary' => $health->summary($checks), 'checkedAt' => now()->toIso8601String()]);
    }
}
