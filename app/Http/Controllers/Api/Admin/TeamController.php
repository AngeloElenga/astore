<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Équipe admin : réservé au Super Admin. */
class TeamController extends Controller
{
    public function index()
    {
        $admins = User::where('role', UserRole::Admin->value)->orderByDesc('is_super_admin')->orderBy('name')->get();

        return response()->json([
            'data'        => $admins->map(fn (User $u) => $this->format($u))->values(),
            'permissions' => config('admin_permissions.permissions'),
            'profiles'    => config('admin_permissions.profiles'),
            'enabled'     => User::adminRolesEnabled(),
        ]);
    }

    /** Ajoute à l'équipe une personne déjà inscrite (compte client), retrouvée par email ou téléphone. */
    public function store(Request $request)
    {
        $data = $this->validated($request, true);

        $login = trim($data['login']);
        $phone = preg_replace('/\D/', '', $login);
        if (str_starts_with($phone, '0')) {
            $phone = '243' . substr($phone, 1);
        }

        $user = User::where('email', $login)->orWhere(fn ($q) => $phone !== '' ? $q->where('phone', $phone) : $q->whereRaw('1 = 0'))->first();

        if (! $user) {
            throw ValidationException::withMessages(['login' => ['Aucun compte avec cet email ou ce numéro. La personne doit d’abord s’inscrire comme client.']]);
        }
        if ($user->role === UserRole::Admin) {
            throw ValidationException::withMessages(['login' => ['Cette personne fait déjà partie de l’équipe.']]);
        }
        if ($user->role !== UserRole::Client || ! $user->is_active) {
            throw ValidationException::withMessages(['login' => ['Seul un compte client actif peut rejoindre l’équipe (pas un vendeur ni un livreur).']]);
        }

        $user->forceFill([
            'role'               => UserRole::Admin,
            'is_super_admin'     => (bool) ($data['is_super_admin'] ?? false),
            'admin_title'        => $data['title'] ?? null,
            'admin_permissions'  => $data['permissions'] ?? [],
            'admin_refund_limit' => $data['refund_limit'] ?? null,
        ])->save();

        $user->tokens()->delete();   // reconnexion obligatoire, avec la double vérification à activer

        return response()->json($this->format($user->fresh()), 201);
    }

    public function update(Request $request, User $user)
    {
        abort_unless($user->role === UserRole::Admin, 404);
        $data = $this->validated($request, false);

        if (array_key_exists('is_super_admin', $data) && ! $data['is_super_admin']) {
            $this->guardLastSuperAdmin($user, 'retirer le statut de Super Admin au');
        }
        if ((int) $user->id === (int) $request->user()->id && array_key_exists('is_super_admin', $data) && ! $data['is_super_admin']) {
            throw ValidationException::withMessages(['is_super_admin' => ['Vous ne pouvez pas vous retirer vous-même le statut de Super Admin.']]);
        }

        $before = $this->format($user);

        $changes = [];
        if (array_key_exists('is_super_admin', $data)) $changes['is_super_admin'] = (bool) $data['is_super_admin'];
        if (array_key_exists('title', $data))          $changes['admin_title'] = $data['title'];
        if (array_key_exists('permissions', $data))    $changes['admin_permissions'] = $data['permissions'];
        if (array_key_exists('refund_limit', $data))   $changes['admin_refund_limit'] = $data['refund_limit'];
        $user->forceFill($changes)->save();

        $request->attributes->set('audit_changes', \App\Support\Audit::diff($before, $this->format($user->fresh())));

        return response()->json($this->format($user->fresh()));
    }

    /** Retire de l'équipe : le compte redevient un compte client. */
    public function destroy(Request $request, User $user)
    {
        abort_unless($user->role === UserRole::Admin, 404);

        if ((int) $user->id === (int) $request->user()->id) {
            throw ValidationException::withMessages(['user' => ['Vous ne pouvez pas vous retirer vous-même de l’équipe.']]);
        }
        $this->guardLastSuperAdmin($user, 'retirer');

        $user->forceFill([
            'role' => UserRole::Client, 'is_super_admin' => false, 'admin_permissions' => null,
            'admin_title' => null, 'admin_refund_limit' => null,
        ])->save();
        $user->tokens()->delete();

        return response()->noContent();
    }

    private function guardLastSuperAdmin(User $user, string $verb): void
    {
        if ($user->is_super_admin && User::where('role', UserRole::Admin->value)->where('is_super_admin', true)->count() <= 1) {
            throw ValidationException::withMessages(['user' => ["Impossible de {$verb} dernier Super Admin : nommez-en un autre d’abord."]]);
        }
    }

    private function validated(Request $request, bool $creating): array
    {
        return $request->validate([
            'login'          => [$creating ? 'required' : 'prohibited', 'string', 'max:150'],
            'is_super_admin' => ['sometimes', 'boolean'],
            'title'          => ['sometimes', 'nullable', 'string', 'max:60'],
            'permissions'    => ['sometimes', 'array'],
            'permissions.*'  => [Rule::in(array_keys(config('admin_permissions.permissions')))],
            'refund_limit'   => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:1000000'],
        ]);
    }

    private function format(User $u): array
    {
        return [
            'id'            => $u->id,
            'name'          => $u->name,
            'email'         => $u->email,
            'phone'         => $u->phone,
            'isSuperAdmin'  => (bool) $u->is_super_admin,
            'title'         => $u->admin_title,
            'permissions'   => $u->admin_permissions ?? [],
            'refundLimit'   => $u->admin_refund_limit !== null ? (float) $u->admin_refund_limit : null,
            'twoFactor'     => $u->two_factor_confirmed_at !== null,
            'isActive'      => (bool) $u->is_active,
        ];
    }
}
