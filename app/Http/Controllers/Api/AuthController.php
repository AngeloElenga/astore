<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\LegalService;
use App\Services\PhoneVerificationService;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = new User(array_merge(
            $request->safe()->only(['name', 'email', 'password']),
            ['phone' => Phone::normalize($request->validated('phone'))]
        ));

        // Le rôle et l'état sont fixés ICI, jamais pris tels quels dans la requête
        $user->role = $request->enum('role', UserRole::class) ?? UserRole::Client;
        $user->is_active = true;
        $user->whatsapp_opt_in_at = $request->boolean('accept_whatsapp') ? now() : null;
        $user->save();

        if ($request->boolean('accept_terms')) {
            app(LegalService::class)->acceptAll($user, $request->ip());
        }

        // Le code part tout de suite ; en cas d'échec, l'utilisateur pourra le redemander
        try {
            app(PhoneVerificationService::class)->send($user);
        } catch (\Throwable $e) {
            // volontairement ignoré
        }

        return response()->json([
            'user'  => new UserResource($user),
            'token' => $user->createToken('auth_token')->plainTextToken,
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->validated('email'))->first();

        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Email ou mot de passe incorrect.'],
            ]);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'Ce compte est désactivé.'], 403);
        }

        return response()->json([
            'user'  => new UserResource($user->load(['vendorProfile', 'driverProfile'])),
            'token' => $user->createToken('auth_token')->plainTextToken,
        ]);
    }

    public function updateProfile(Request $request): UserResource
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:255']]);

        $request->user()->update($data);

        return new UserResource($request->user()->load(['vendorProfile', 'driverProfile']));
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user()->load(['vendorProfile', 'driverProfile']));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Déconnecté.']);
    }
}