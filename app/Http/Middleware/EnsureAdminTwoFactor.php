<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Ferme l'administration tant que l'admin n'a pas activé sa double authentification. */
class EnsureAdminTwoFactor
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if ($user?->isAdmin() && $user->two_factor_confirmed_at === null && config('astore.security.admin_2fa_required', true)) {
            return response()->json([
                'code'    => 'two_factor_required',
                'message' => 'Activez la double authentification pour accéder à l’administration.',
            ], 403);
        }

        return $next($request);
    }
}