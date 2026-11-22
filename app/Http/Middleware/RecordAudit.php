<?php

namespace App\Http\Middleware;

use App\Support\Audit;
use Closure;
use Illuminate\Http\Request;

/** audit:admin — enregistre chaque modification réussie (pas les simples consultations). */
class RecordAudit
{
    public function handle(Request $request, Closure $next, string $area = 'admin')
    {
        $response = $next($request);

        if (! in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true) && $response->getStatusCode() < 400) {
            Audit::fromRequest($request, $area);
        }

        return $response;
    }
}
