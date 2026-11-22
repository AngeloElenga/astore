<?php

namespace App\Events;


use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Le livreur d’une commande a bougé. */
class DriverMoved implements ShouldBroadcastNow
{
    public function __construct(public int $orderId, public float $latitude, public float $longitude, public ?string $estimatedDelivery = null) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('orders.' . $this->orderId)];
    }

    public function broadcastAs(): string
    {
        return 'driver.moved';
    }

    public function broadcastWith(): array
    {
        return [
            'orderId'           => $this->orderId,
            'latitude'          => $this->latitude,
            'longitude'         => $this->longitude,
            'estimatedDelivery' => $this->estimatedDelivery,
        ];
    }
}
