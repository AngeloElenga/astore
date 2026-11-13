<?php

namespace App\Http\Controllers\Api\Driver;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\DeliveryResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Services\RoutingService;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function available(Request $request, DeliveryService $deliveries)
    {
        return OrderResource::collection($deliveries->availableOrders($request->user()));
    }

    public function claim(Request $request, Order $order, DeliveryService $deliveries)
    {
        $delivery = $deliveries->claim($request->user(), $order);

        return (new DeliveryResource($delivery->load(DeliveryController::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    /** Le trafic jusqu'à la boutique, puis jusqu'au client. */
    public function route(Request $request, Order $order, RoutingService $routing)
    {
        $driver = $request->user();
        $mine   = (int) $order->driver_id === (int) $driver->id;

        abort_unless($mine || ($order->status === OrderStatus::Prete && $order->driver_id === null), 403);

        $profile = $driver->driverProfile;

        abort_if($profile->current_latitude === null, 409, 'Activez votre position.');

        return response()->json([
            'toPickup' => $routing->estimate(
                $profile->current_latitude, $profile->current_longitude,
                $order->pickup_latitude, $order->pickup_longitude,
            )->toArray(),
            'toClient' => $routing->estimate(
                $order->pickup_latitude, $order->pickup_longitude,
                $order->delivery_latitude, $order->delivery_longitude,
            )->toArray(),
        ]);
    }
}