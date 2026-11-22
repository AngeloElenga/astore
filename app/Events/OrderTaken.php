<?php

namespace App\Events;


use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Une commande a été prise : elle disparaît chez les autres livreurs. */
class OrderTaken implements ShouldBroadcastNow
{
    public function __construct(public int $orderId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('drivers')];
    }

    public function broadcastAs(): string
    {
        return 'order.taken';
    }

    public function broadcastWith(): array
    {
        return ['id' => $this->orderId];
    }
}
