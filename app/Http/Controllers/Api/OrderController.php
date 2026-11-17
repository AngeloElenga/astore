<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CancelOrderRequest;
use App\Http\Requests\Client\StoreOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\CheckoutService;
use App\Services\OrderWorkflow;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function index(Request $request)
    {
        $orders = $request->user()->orders()
            ->with(['items', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city'])
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->latest()
            ->paginate(10);

        return OrderResource::collection($orders);
    }

    public function store(StoreOrderRequest $request, CheckoutService $checkout)
    {
        $user = $request->user();

        $address = $user->addresses()->findOrFail($request->validated('address_id'));

        $orders = $checkout->place(
            $user,
            $address,
            $request->validated('items'),
            $request->validated('notes'),
        );

        return OrderResource::collection($orders)->response()->setStatusCode(201);
    }

    public function show(Order $order)
    {
        $this->authorize('view', $order);

        return new OrderResource($order->load([
            'items', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'driver:id,name,phone,rating_average,rating_count', 'statusHistory', 'delivery.driver.driverProfile',
        ]));
    }

    public function cancel(CancelOrderRequest $request, Order $order, OrderWorkflow $workflow)
    {
        $order = $workflow->transition(
            $order, OrderStatus::Annulee, $request->user(), 'cancel', $request->validated('reason')
        );

        return new OrderResource($order->load(['items', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'driver:id,name,phone,rating_average,rating_count', 'statusHistory']));
    }
}
