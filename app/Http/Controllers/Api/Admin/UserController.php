<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\DepositService;
use Illuminate\Http\Request;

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
            if ($user->role === UserRole::Livreur && $request->boolean('is_validated')) {
                app(DepositService::class)->assertReadyForValidation($user);
            }
            $profile = match ($user->role) {
                UserRole::Vendeur => $user->vendorProfile,
                UserRole::Livreur => $user->driverProfile,
                default           => null,
            };

            abort_unless($profile, 422, "Ce compte n'a pas de profil à valider.");

            $profile->forceFill(['is_validated' => $data['is_validated']])->save();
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
}