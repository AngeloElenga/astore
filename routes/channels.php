<?php

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;
use App\Models\VendorStaff;
use Illuminate\Support\Facades\Broadcast;

/*
| Qui peut écouter quoi. Chaque canal est privé : le navigateur demande l'autorisation
| (via le pont Next.js /bff/broadcasting/auth), et Laravel vérifie ici.
*/

// Les notifications d'une personne (nouvelle commande, livreur arrivé, retrait versé…)
Broadcast::channel('users.{id}', fn (User $user, int $id) => (int) $user->id === $id);

// Le suivi d'une commande : client, boutique, livreur de la commande, admin
Broadcast::channel('orders.{orderId}', function (User $user, int $orderId) {
    $order = Order::find($orderId);

    if (! $order) {
        return false;
    }

    // Employé de la boutique (espace « commandes ») : il suit aussi la commande
    $staff = VendorStaff::activeFor($user);
    if ($staff && (int) $staff->vendor_id === (int) $order->vendor_id && $staff->can('orders')) {
        return true;
    }

    return $user->isAdmin() || in_array((int) $user->id, [
        (int) $order->client_id, (int) $order->vendor_id, (int) $order->driver_id,
    ], true);
});

// Les commandes prêtes à prendre : livreurs validés seulement
Broadcast::channel('drivers', fn (User $user) => $user->role === UserRole::Livreur && (bool) $user->driverProfile?->is_validated);
