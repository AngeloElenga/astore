<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureProfileValidated
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        $profile = match ($user?->role) {
            UserRole::Livreur => $user->driverProfile,
            UserRole::Vendeur => $user->vendorProfile,
            default           => null,
        };

        if (! $profile?->is_validated) {
            return response()->json([
                'message' => "Votre compte n'a pas encore été validé par l'administrateur.",
            ], 403);
        }

        return $next($request);
    }
}