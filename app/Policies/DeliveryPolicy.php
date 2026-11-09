<?php

namespace App\Policies;

use App\Models\Delivery;
use App\Models\User;

class DeliveryPolicy
{
    public function view(User $user, Delivery $delivery): bool
    {
        return $user->isAdmin() || $this->owns($user, $delivery);
    }

    /** Agir sur une livraison (récupérer, confirmer...) : uniquement le livreur concerné. */
    public function update(User $user, Delivery $delivery): bool
    {
        return $this->owns($user, $delivery);
    }

    private function owns(User $user, Delivery $delivery): bool
    {
        return (int) $delivery->driver_id === (int) $user->id;
    }
}   