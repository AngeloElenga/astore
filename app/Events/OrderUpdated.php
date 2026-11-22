<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Le statut d’une commande a changé. */
class OrderUpdated implements ShouldBroadcastNow
{
    public function __construct(public Order $order) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('orders.' . $this->order->id)];
    }

    public function broadcastAs(): string
    {
        return 'order.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'id'            => $this->order->id,
            'status'        => $this->order->status->value,
            'paymentStatus' => $this->order->payment_status->value,
        ];
    }
}
