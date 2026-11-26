<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;

class ProductPolicy
{
    public function create(User $user): bool
    {
        return $user->hasRole(UserRole::Vendeur);
    }

    public function view(User $user, Product $product): bool
    {
        return $this->owns($user, $product);
    }

    public function update(User $user, Product $product): bool
    {
        return $this->owns($user, $product);
    }

    public function delete(User $user, Product $product): bool
    {
        return $this->owns($user, $product);
    }

    /** Propriétaire du produit, ou admin. */
    private function owns(User $user, Product $product): bool
    {
        return $user->isAdmin() || (int) $product->vendor_id === (int) $user->id;
    }
}
