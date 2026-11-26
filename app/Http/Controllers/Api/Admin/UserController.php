<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\DepositService;
use App\Services\VendorVerificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    private const RELATIONS = ['vendorProfile', 'driverProfile'];

    public function index(Request $request)
    {
        $this->authorize('viewAny', User::class);

        $role = UserRole::tryFrom((string) $request->query('role'));

        $users = User::query()
            ->with(self::RELATIONS)
            ->when($role, fn ($q) => $q->where('role', $role->value))
            ->when($request->query('status') === 'active', fn ($q) => $q->where('is_active', true))
            ->when($request->query('status') === 'inactive', fn ($q) => $q->where('is_active', false))
            ->when($request->query('validation') === 'pending', fn ($q) => $q->where(function ($w) {
                $w->whereHas('vendorProfile', fn ($p) => $p->where('is_validated', false))
                    ->orWhereHas('driverProfile', fn ($p) => $p->where('is_validated', false));
            }))
            ->when($request->query('search'), fn ($q, $s) => $q->where(function ($w) use ($s) {
                $w->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%");
            }))
            ->latest()
            ->paginate(15);

        return UserResource::collection($users);
    }

    public function show(User $user)
    {
        $this->authorize('view', $user);

        return new UserResource($user->load(self::RELATIONS));
    }

    public function update(UpdateUserRequest $request, User $user)
    {
        $data = $request->validated();

        if (array_key_exists('is_validated', $data)) {
            if ($request->boolean('is_validated')) {
                // 1. Vérification spécifique au livreur (caution et dossier KYC)
                if ($user->role === UserRole::Livreur) {
                    app(DepositService::class)->assertReadyForValidation($user);
                }

                // 2. Vérification commune aux vendeurs et livreurs (téléphone vérifié)
                if (in_array($user->role, [UserRole::Vendeur, UserRole::Livreur], true)
                    && $user->phone_verified_at === null) {
                    throw ValidationException::withMessages([
                        'is_validated' => ["Le numéro de téléphone n'est pas vérifié."],
                    ]);
                }

                if (in_array($user->role, [UserRole::Vendeur, UserRole::Livreur], true)
                    && $request->boolean('is_validated')
                    && $user->email_verified_at === null) {
                    throw ValidationException::withMessages(['is_validated' => ["L'adresse email n'est pas vérifiée."]]);
                }

                // Vérification des boutiques : position de l'échoppe confirmée (palier « Vendeur Approuvé »)
                if ($user->role === UserRole::Vendeur) {
                    app(VendorVerificationService::class)->assertReadyForValidation($user);
                }
            }

            $profile = match ($user->role) {
                UserRole::Vendeur => $user->vendorProfile,
                UserRole::Livreur => $user->driverProfile,
                default => null,
            };

            abort_unless($profile, 422, "Ce compte n'a pas de profil à valider.");

            $profile->forceFill(['is_validated' => $data['is_validated']])->save();
            if ($user->role === UserRole::Vendeur) {
                app(VendorVerificationService::class)->syncTier($profile);
            }
        }

        if (array_key_exists('is_active', $data)) {
            $user->forceFill(['is_active' => $data['is_active']])->save();

            // Un compte désactivé perd toutes ses connexions en cours
            if (! $data['is_active']) {
                $user->tokens()->delete();
            }
        }

        return new UserResource($user->load(self::RELATIONS));
    }

    /** Photo de la pièce d'identité d'un livreur : visible uniquement par l'admin. */
    public function idDocument(User $user)
    {
        $this->authorize('view', $user);

        $path = $user->driverProfile?->id_document_photo;

        abort_unless($path && Storage::disk('local')->exists($path), 404, 'Aucune pièce envoyée.');

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store']);
    }
}
