<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\FulfillmentService;
use App\Services\OrderWorkflow;
use App\Services\PlatformSettings;
use Illuminate\Console\Command;

/** Retrait en boutique : la commande prête que le client n'est pas venu chercher est annulée (stock remis, paiement remboursé). */
class ExpirePickups extends Command
{
    protected $signature = 'pickups:expire';

    protected $description = 'Annule les retraits en boutique non récupérés dans le délai';

    public function handle(OrderWorkflow $workflow, PlatformSettings $settings): int
    {
        $all = $settings->all();
        $hours = (int) ($all['delivery']['pickup_hold_hours'] ?? 72);
        // Réservation avec acompte (véhicule…) : plus de temps pour venir voir l'article
        $depositHours = (int) ($all['deposit']['hold_days'] ?? 14) * 24;
        $count = 0;

        Order::where('fulfillment', FulfillmentService::PICKUP)
            ->where('status', OrderStatus::Prete->value)
            ->where(fn ($q) => $q->where(fn ($w) => $w->where('is_deposit', false)->where('ready_at', '<=', now()->subHours($hours)))
                ->orWhere(fn ($w) => $w->where('is_deposit', true)->where('ready_at', '<=', now()->subHours($depositHours))))
            ->each(function (Order $order) use ($workflow, $hours, $depositHours, &$count) {
                $limit = $order->is_deposit ? ($depositHours / 24).' jours' : "{$hours} heures";
                try {
                    $workflow->transition($order, OrderStatus::Annulee, null, null, "Commande non retirée à la boutique dans les {$limit}.");
                    $count++;
                } catch (\Throwable $e) {
                    report($e);
                }
            });

        $this->info("{$count} retrait(s) annulé(s).");

        return self::SUCCESS;
    }
}
