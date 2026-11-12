<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CancelOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderWorkflow;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    private const RELATIONS = ['items', 'client:id,name,phone,rating_average,rating_count', 'statusHistory', 'delivery.driver.driverProfile'];

    public function index(Request $request)
    {
        $orders = $request->user()->vendorOrders()->settled()
            ->with(['items', 'client:id,name,phone,rating_average,rating_count'])
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->latest()
            ->paginate(10);

        return OrderResource::collection($orders);
    }

    public function show(Order $order)
    {
        $this->authorize('view', $order);

        return new OrderResource($order->load(self::RELATIONS));
    }

    public function accept(Request $request, Order $order, OrderWorkflow $workflow)
    {
        return $this->move($request, $order, $workflow, OrderStatus::Acceptee, 'accept');
    }

    public function prepare(Request $request, Order $order, OrderWorkflow $workflow)
    {
        return $this->move($request, $order, $workflow, OrderStatus::EnPreparation, 'prepare');
    }

    public function ready(Request $request, Order $order, OrderWorkflow $workflow)
    {
        return $this->move($request, $order, $workflow, OrderStatus::Prete, 'ready');
    }

    public function cancel(CancelOrderRequest $request, Order $order, OrderWorkflow $workflow)
    {
        return $this->move(
            $request, $order, $workflow, OrderStatus::Annulee, 'cancel', $request->validated('reason')
        );
    }

    private function move(
        Request $request,
        Order $order,
        OrderWorkflow $workflow,
        OrderStatus $to,
        string $ability,
        ?string $note = null
    ) {
        $order = $workflow->transition($order, $to, $request->user(), $ability, $note);

        return new OrderResource($order->load(self::RELATIONS));
    }
}