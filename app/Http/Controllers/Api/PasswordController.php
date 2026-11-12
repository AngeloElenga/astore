<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PasswordResetService;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class PasswordController extends Controller
{
    public function forgot(Request $request, PasswordResetService $service)
    {
        $data = $request->validate(['phone' => ['required', 'string', 'max:20']]);

        $service->send($data['phone']);

        return response()->json(['sent' => true]);   // même réponse que le numéro existe ou non
    }

    public function reset(Request $request, PasswordResetService $service)
    {
        $data = $request->validate([
            'phone'    => ['required', 'string', 'max:20'],
            'code'     => ['required', 'digits:6'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $service->reset($data['phone'], $data['code'], $data['password']);

        return response()->json(['reset' => true]);
    }

    /** Changer son mot de passe quand on est connecté. */
    public function change(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password:sanctum'],
            'password'         => ['required', 'string', 'min:8', 'confirmed', 'different:current_password'],
        ]);

        $user = $request->user();
        $user->forceFill(['password' => $data['password']])->save();

        // Les autres appareils sont déconnectés ; celui-ci reste connecté
        $token = $user->currentAccessToken();
        $keep  = $token instanceof PersonalAccessToken ? $token->id : null;

        $user->tokens()->when($keep, fn ($q) => $q->where('id', '!=', $keep))->delete();

        return response()->json(['changed' => true]);
    }
}