<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\TwoFactorService;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;

class TwoFactorController extends Controller
{
    /** Démarre la configuration (mot de passe exigé). */
    public function setup(Request $request, TwoFactorService $twoFactor)
    {
        $request->validate(['current_password' => ['required', 'current_password:sanctum']]);

        return response()->json($twoFactor->begin($request->user()));
    }

    public function confirm(Request $request, TwoFactorService $twoFactor)
    {
        $data = $request->validate(['code' => ['required', 'digits:6']]);

        return response()->json(['recoveryCodes' => $twoFactor->confirm($request->user(), $data['code'])]);
    }

    /** Désactivation : interdite aux admins, pour qui elle est obligatoire. */
    public function disable(Request $request, TwoFactorService $twoFactor)
    {
        $user = $request->user();

        abort_if($user->isAdmin(), 403, 'La double authentification est obligatoire pour les administrateurs.');

        $data = $request->validate(['code' => ['required', 'string']]);
        abort_unless($twoFactor->check($user, $data['code']), 422, 'Code incorrect.');

        $twoFactor->disable($user);

        return response()->json(['twoFactorEnabled' => false]);
    }

    /** Deuxième étape de la connexion : le code remplace la session en attente par un vrai token. */
    public function challenge(Request $request, TwoFactorService $twoFactor)
    {
        $data = $request->validate(['challenge' => ['required', 'string'], 'code' => ['required', 'string', 'max:20']]);

        try {
            $payload = json_decode(Crypt::decryptString($data['challenge']), true);
        } catch (DecryptException) {
            $payload = null;
        }

        $expired = fn () => ValidationException::withMessages(['code' => ['Session expirée : reconnectez-vous.']]);

        if (! $payload || ($payload['exp'] ?? 0) < now()->timestamp) {
            throw $expired();
        }

        $user = User::find($payload['id'] ?? 0);

        if (! $user || ! $user->is_active || ! $user->two_factor_confirmed_at) {
            throw $expired();
        }

        if (! $twoFactor->check($user, $data['code'])) {
            throw ValidationException::withMessages(['code' => ['Code incorrect.']]);
        }

        return response()->json([
            'user' => new UserResource($user->load(['vendorProfile', 'driverProfile'])),
            'token' => $user->createToken('auth_token')->plainTextToken,
        ]);
    }
}
