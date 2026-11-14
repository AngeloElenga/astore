<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\SocialAccount;
use App\Services\EmailVerificationService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EmailVerificationController extends Controller
{
    public function send(Request $request, EmailVerificationService $emails)
    {
        $emails->send($request->user());

        return response()->json(['sent' => true]);
    }

    public function verify(Request $request, EmailVerificationService $emails)
    {
        $data = $request->validate(['code' => ['required', 'digits:6']]);

        $emails->verify($request->user(), $data['code']);

        return response()->json(['emailVerified' => true]);
    }

    /** Changer d'adresse : elle redevient non vérifiée, un code part tout de suite. */
    public function update(Request $request, EmailVerificationService $emails)
    {
        $user        = $request->user();
        $hasPassword = ! SocialAccount::where('user_id', $user->id)->exists();

        $data = $request->validate([
            'email'            => ['required', 'email:rfc', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'current_password' => [Rule::requiredIf($hasPassword), 'nullable', 'current_password:sanctum'],
        ]);

        $user->forceFill(['email' => mb_strtolower($data['email']), 'email_verified_at' => null])->save();

        try {
            $emails->send($user);
        } catch (\Throwable $e) {
            report($e);
        }

        return new UserResource($user->load(['vendorProfile', 'driverProfile']));
    }
}