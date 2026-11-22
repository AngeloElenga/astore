<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Une commande est prête : les livreurs rechargent leur liste. */
class OrderReadyForDrivers implements ShouldBroadcastNow
{
    public function __construct(public Order $order) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('drivers')];
    }

    public function broadcastAs(): string
    {
        return 'order.ready';
    }

    public function broadcastWith(): array
    {
        return [
            'id'        => $this->order->id,
            'latitude'  => $this->order->pickup_latitude,
            'longitude' => $this->order->pickup_longitude,
        ];
    }
}
