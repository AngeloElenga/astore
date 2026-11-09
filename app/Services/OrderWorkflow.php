<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use App\Enums\DeliveryStatus;
class OrderWorkflow
{
    /**
     * Change le statut d'une commande, de façon sûre.
     *
     * @param string $ability  Nom de l'action dans OrderPolicy (accept, prepare, ready, cancel)
     */
    public function transition(
        Order $order,
        OrderStatus $to,
        User $actor,
        string $ability,
        ?string $note = null
    ): Order {
        return DB::transaction(function () use ($order, $to, $actor, $ability, $note) {
            // On verrouille puis on RELIT la commande : le statut est celui d'maintenant
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            // La Policy est vérifiée sur cet état à jour (évite les actions simultanées)
            Gate::forUser($actor)->authorize($ability, $order);

            if (! $order->status->canTransitionTo($to)) {
                abort(409, "Impossible de passer la commande de « {$order->status->value} » à « {$to->value} ».");
            }

            $from = $order->status;
            
            $order->update(['status' => $to]);

            $order->statusHistory()->create([
                'status'  => $to,
                'user_id' => $actor->id,
                'note'    => $note,
            ]);

            if ($to === OrderStatus::Annulee) {
                // Le colis est déjà parti avec le livreur : pas de remise en stock automatique
                if ($from !== OrderStatus::EnLivraison) {
                    $this->restock($order);
                }

                // Ferme la livraison en cours : le livreur redevient libre
                $order->delivery()->active()->update(['status' => DeliveryStatus::Annulee->value]);
            }

            return $order;
        });
    }

    /** Remet en stock les quantités de la commande annulée. */
    private function restock(Order $order): void
    {
        foreach ($order->items as $item) {
            Product::withTrashed()
                ->whereKey($item->product_id)
                ->increment('stock', $item->quantity);
        }
    }
}