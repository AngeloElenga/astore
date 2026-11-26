<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isAdmin();
    }

    public function view(User $user, User $target): bool
    {
        return $user->isAdmin();
    }

    /** Un admin gère les autres comptes, jamais le sien (évite de se désactiver soi-même). */
    public function update(User $user, User $target): bool
    {
        return $user->isAdmin() && $user->id !== $target->id;
    }
}
