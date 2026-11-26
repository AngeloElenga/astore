<?php

namespace App\Policies;

use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    /** Voir une commande : le client, le vendeur, le livreur affecté, ou l'admin. */
    // Remplace view()
    public function view(User $user, Order $order): bool
    {
        if ($user->isAdmin() || (int) $order->client_id === (int) $user->id) {
            return true;
        }

        // Vendeur et livreur ne voient une commande qu'une fois le paiement réglé
        // … et, pour un achat groupé, une fois le groupe complet
        return $order->visibleToVendor()
            && ((int) $order->vendor_id === (int) $user->id || (int) $order->driver_id === (int) $user->id);
    }

    // Remplace accept()
    public function accept(User $user, Order $order): bool
    {
        return $this->isVendorOf($user, $order) && $order->canBeFulfilled();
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
            // Tant que le paiement est en cours, le client attend son résultat (ou l'expiration)
            return $order->status === OrderStatus::EnAttente
                && $order->payment_status !== OrderPaymentStatus::Unpaid;
        }

        if ($this->isVendorOf($user, $order)) {
            // Retrait en boutique : le client n'est pas venu dans le délai annoncé
            if ($order->fulfillment === 'pickup' && $order->status === OrderStatus::Prete) {
                $hold = (int) (app(\App\Services\PlatformSettings::class)->all()['delivery']['pickup_hold_hours'] ?? 72);

                // (au moins 24 h après « prête », et 3 jours pour une réservation avec acompte)
                return $order->ready_at !== null && $order->ready_at->lte(now()->subHours($order->is_deposit ? 72 : min(24, $hold)));
            }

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

    /** Noter : une personne de la commande, une fois la commande livrée. */
    public function rate(User $user, Order $order): bool
    {
        return $order->status === OrderStatus::Livree
            && in_array((int) $user->id, [(int) $order->client_id, (int) $order->vendor_id, (int) $order->driver_id], true);
    }
}
