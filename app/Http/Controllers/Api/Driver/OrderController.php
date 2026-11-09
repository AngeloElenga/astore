<?php

namespace App\Http\Controllers\Api\Driver;

use App\Http\Controllers\Controller;
use App\Http\Resources\DeliveryResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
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
}