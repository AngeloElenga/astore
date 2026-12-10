<?php

namespace App\Http\Middleware;

use App\Services\PlatformSettings;
use Closure;
use Illuminate\Http\Request;

class EnsureFeatureEnabled
{
    public function __construct(private PlatformSettings $settings) {}

    public function handle(Request $request, Closure $next, string $feature)
    {
        abort_unless($this->settings->all()['features'][$feature] ?? false, 404, "Cette fonctionnalité n'est pas encore disponible.");

        return $next($request);
    }
}
