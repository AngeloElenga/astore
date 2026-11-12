<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePhoneVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Si WhatsApp est désactivé (« off »), aucun code ne peut être envoyé : la vérification n'est pas exigée
        if (config('whatsapp.driver') !== 'off' && $user && $user->phone_verified_at === null) {
            return response()->json([
                'code'    => 'phone_not_verified',
                'message' => 'Vérifiez votre numéro de téléphone pour continuer.',
            ], 403);
        }

        return $next($request);
    }
}