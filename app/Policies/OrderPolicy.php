<?php

namespace App\Policies;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    /** Voir une commande : le client, le vendeur, le livreur affecté, ou l'admin. */
    public function view(User $user, Order $order): bool
    {
        return $user->isAdmin()
            || (int) $order->client_id === (int) $user->id
            || (int) $order->vendor_id === (int) $user->id
            || (int) $order->driver_id === (int) $user->id;
    }

    public function accept(User $user, Order $order): bool
    {
        return $this->isVendorOf($user, $order);
    }

    public function prepare(User $user, Order $order): bool
    {
        return $this->isVendorOf($user, $order);
    }

    public function ready(User $user, Order $order): bool
    {
        return $this->isVendorOf($user, $order);
    }

    public function cancel(User $user, Order $order): bool
    {
        if ($user->isAdmin()) {
            return ! in_array($order->status, [OrderStatus::Livree, OrderStatus::Annulee], true);
        }
        
        if ($this->isClientOf($user, $order)) {
            return $order->status === OrderStatus::EnAttente;
        }

        if ($this->isVendorOf($user, $order)) {
            return in_array($order->status, [
                OrderStatus::EnAttente,
                OrderStatus::Acceptee,
                OrderStatus::EnPreparation,
            ], true);
        }

        return false;
    }

    private function isVendorOf(User $user, Order $order): bool
    {
        return $user->hasRole(UserRole::Vendeur) && (int) $order->vendor_id === (int) $user->id;
    }

    private function isClientOf(User $user, Order $order): bool
    {
        return $user->hasRole(UserRole::Client) && (int) $order->client_id === (int) $user->id;
    }

    /** Accepter une commande disponible : tout livreur (la validation est vérifiée par le middleware). */
    public function claim(User $user, Order $order): bool
    {
        return $user->hasRole(UserRole::Livreur);
    }

    public function startDelivery(User $user, Order $order): bool
    {
        return $this->isDriverOf($user, $order) && $order->status === OrderStatus::Prete;
    }

    public function completeDelivery(User $user, Order $order): bool
    {
        return $this->isDriverOf($user, $order) && $order->status === OrderStatus::EnLivraison;
    }

    private function isDriverOf(User $user, Order $order): bool
    {
        return $user->hasRole(UserRole::Livreur) && (int) $order->driver_id === (int) $user->id;
    }

    public function viewAny(User $user): bool
    {
        return $user->isAdmin();
    }

    public function unassignDriver(User $user, Order $order): bool
    {
        return $user->isAdmin();
    }
}