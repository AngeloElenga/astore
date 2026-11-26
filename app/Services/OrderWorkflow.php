<?php

namespace App\Services;

use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Events\OrderReadyForDrivers;
use App\Events\OrderUpdated;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Support\Realtime;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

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
     * @param  string  $ability  Nom de l'action dans OrderPolicy (accept, prepare, ready, cancel)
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

            $order->update(['status' => $to] + ($to === OrderStatus::Prete ? ['ready_at' => now()] : []));

            $order->statusHistory()->create([
                'status' => $to,
                // Employé d'une boutique : c'est lui qui est noté dans l'historique
                'user_id' => (app()->bound('request') ? request()->attributes->get('staff_actor')?->id : null) ?? $actor?->id,
                'note' => $note,
            ]);

            if ($to === OrderStatus::Annulee) {
                // Livraison ratée : le colis est revenu à la boutique, il retourne en stock
                $returned = $order->delivery()->where('status', DeliveryStatus::Retour->value)->exists();

                if ($from !== OrderStatus::EnLivraison || $returned) {
                    $this->restock($order);
                }

                $order->delivery()->active()->update(['status' => DeliveryStatus::Annulee->value]);

                if ($returned) {
                    app(FailedDeliveryService::class)->settleReturn($order);   // remboursement hors frais de livraison si faute du client
                } else {
                    $this->refund->refundIfPaid($order);
                }

                // Abonnement livraison : la course remisée est rendue au client
                app(DeliveryPassService::class)->orderCancelled($order);
            }

            $this->notifier->orderStatus($order, $to, $actor, $note);

            // Parrainage, fidélité, niveau du livreur : jamais bloquants pour la livraison
            if ($to === OrderStatus::Livree) {
                foreach ([
                    fn () => app(ReferralService::class)->orderDelivered($order),
                    fn () => app(LoyaltyService::class)->orderDelivered($order),
                    fn () => $order->driver ? app(DriverLevelService::class)->refresh($order->driver) : null,
                ] as $step) {
                    try {
                        $step();
                    } catch (\Throwable $e) {
                        report($e);
                    }
                }
            }

            // Temps réel : le suivi se met à jour, et les livreurs voient la commande prête
            Realtime::send(new OrderUpdated($order));
            if ($to === OrderStatus::Prete && $order->driver_id === null && $order->fulfillment === FulfillmentService::DRIVER) {
                Realtime::send(new OrderReadyForDrivers($order));
            }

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
                ProductVariant::whereKey($item->variant_id)->increment('stock', $item->quantity);
            }

            $this->stockAlerts->restocked($product, $previous);
        }
    }
}
