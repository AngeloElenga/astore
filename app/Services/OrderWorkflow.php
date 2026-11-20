<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use App\Enums\DeliveryStatus;
use App\Services\Notifier;

class OrderWorkflow
{
    public function __construct(
        private RefundService $refund,
        private Notifier $notifier,
        private StockAlertService $stockAlerts,
    ) {}

    /**
     * Change le statut d'une commande, de façon sûre.
     *
     * @param string $ability  Nom de l'action dans OrderPolicy (accept, prepare, ready, cancel)
     */
    public function transition(
        Order $order,
        OrderStatus $to,
        ?User $actor,
        ?string $ability = null,
        ?string $note = null
        ): Order {
        return DB::transaction(function () use ($order, $to, $actor, $ability, $note) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            // Sans acteur (action du système), pas de Policy
            if ($actor !== null && $ability !== null) {
                Gate::forUser($actor)->authorize($ability, $order);
            }

            if (! $order->status->canTransitionTo($to)) {
                abort(409, "Impossible de passer la commande de « {$order->status->value} » à « {$to->value} ».");
            }

            $from = $order->status;

            $order->update(['status' => $to]);

            $order->statusHistory()->create([
                'status'  => $to,
                'user_id' => $actor?->id,
                'note'    => $note,
            ]);

            if ($to === OrderStatus::Annulee) {
                if ($from !== OrderStatus::EnLivraison) {
                    $this->restock($order);
                }

                $order->delivery()->active()->update(['status' => DeliveryStatus::Annulee->value]);
                $this->refund->refundIfPaid($order);
            }

            // TODO: Envoyer une notification au client
            $this->notifier->orderStatus($order, $to, $actor);

            return $order;
        });
    }

    /** Remet en stock les quantités de la commande annulée, et prévient les clients qui attendaient. */
    private function restock(Order $order): void
    {
        foreach ($order->items as $item) {
            $product = Product::withTrashed()->lockForUpdate()->find($item->product_id);

            if (! $product) {
                continue;
            }

            $previous = $product->stock;
            $product->increment('stock', $item->quantity);

            if ($item->variant_id) {
                \App\Models\ProductVariant::whereKey($item->variant_id)->increment('stock', $item->quantity);
            }

            $this->stockAlerts->restocked($product, $previous);
        }
    }

}
