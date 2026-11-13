<?php

namespace App\Http\Middleware;

use App\Services\LegalService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTermsAccepted
{
    public function __construct(private LegalService $legal) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() && ($pending = $this->legal->pending($request->user()))) {
            return response()->json([
                'code'    => 'terms_not_accepted',
                'message' => "Acceptez les nouvelles conditions d'utilisation pour continuer.",
                'pending' => $pending,
            ], 403);
        }

        return $next($request);
    }
}