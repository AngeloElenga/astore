<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\EmailNotifier;
use App\Services\PasswordResetService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class PasswordController extends Controller
{

    public function __construct(
        private EmailNotifier $emails,
    ) {}

    public function forgot(Request $request, PasswordResetService $service)
    {
        $data = $request->validate([
            'phone'   => ['required_without:email', 'nullable', 'string', 'max:20'],
            'email'   => ['required_without:phone', 'nullable', 'email', 'max:255'],
            'channel' => ['nullable', Rule::in(['whatsapp', 'sms'])],
        ]);

        $service->send($data['phone'] ?? null, $data['email'] ?? null, $data['channel'] ?? null);

        return response()->json(['sent' => true]);
    }

    public function reset(Request $request, PasswordResetService $service)
    {
        $data = $request->validate([
            'phone'    => ['required_without:email', 'nullable', 'string', 'max:20'],
            'email'    => ['required_without:phone', 'nullable', 'email', 'max:255'],
            'code'     => ['required', 'digits:6'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $service->reset($data['phone'] ?? null, $data['email'] ?? null, $data['code'], $data['password']);

        return response()->json(['reset' => true]);
    }

    /** Changer son mot de passe quand on est connecté. */
    public function change(Request $request)
    {
        $user = $request->user();
        $own  = ! $user->passwordless;

        $data = $request->validate([
            'current_password' => [Rule::requiredIf($own), 'nullable', 'current_password:sanctum'],
            'password'         => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user->forceFill(['password' => $data['password'], 'passwordless' => false])->save();

        // Les autres appareils sont déconnectés ; celui-ci reste connecté
        $token = $user->currentAccessToken();
        $keep  = $token instanceof PersonalAccessToken ? $token->id : null;

        $user->tokens()->when($keep, fn ($q) => $q->where('id', '!=', $keep))->delete();

        $this->emails->passwordChanged($user);

        return response()->json(['changed' => true]);
    }
}