<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CancelOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Services\OrderWorkflow;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    private const RELATIONS = [
        'items',
        'vendor:id,name,rating_average,rating_count',
        'client:id,name,phone,rating_average,rating_count',
        'driver:id,name,phone,rating_average,rating_count',
        'statusHistory',
        'delivery.driver.driverProfile',
        'vendor.vendorProfile:id,user_id,business_name,street,district,city',
    ];

    public function index(Request $request)
    {
        $this->authorize('viewAny', Order::class);

        $request->validate([
            'status'   => ['nullable', Rule::enum(OrderStatus::class)],
            'currency' => ['nullable', Rule::enum(Currency::class)],
            'from'     => ['nullable', 'date'],
            'to'       => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $orders = Order::query()
            ->with(['items', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'client:id,name,phone,rating_average,rating_count', 'driver:id,name,phone,rating_average,rating_count'])
            ->when($request->query('status'), fn ($q, $v) => $q->where('status', $v))
            ->when($request->query('currency'), fn ($q, $v) => $q->where('currency', $v))
            ->when($request->query('vendor_id'), fn ($q, $v) => $q->where('vendor_id', $v))
            ->when($request->query('client_id'), fn ($q, $v) => $q->where('client_id', $v))
            ->when($request->query('search'), fn ($q, $v) => $q->where('order_number', 'like', "%{$v}%"))
            ->when($request->query('from'), fn ($q, $v) => $q->where('created_at', '>=', Carbon::parse($v)->startOfDay()))
            ->when($request->query('to'), fn ($q, $v) => $q->where('created_at', '<=', Carbon::parse($v)->endOfDay()))
            ->latest()
            ->paginate(15);

        return OrderResource::collection($orders);
    }

    public function show(Order $order)
    {
        $this->authorize('view', $order);

        return new OrderResource($order->load(self::RELATIONS));
    }

    public function cancel(CancelOrderRequest $request, Order $order, OrderWorkflow $workflow)
    {
        $order = $workflow->transition(
            $order, OrderStatus::Annulee, $request->user(), 'cancel', $request->validated('reason')
        );

        return new OrderResource($order->load(self::RELATIONS));
    }

    /** Retire le livreur d'une livraison pas encore récupérée : la commande retourne dans la liste. */
    public function unassignDriver(Order $order, DeliveryService $service)
    {
        $this->authorize('unassignDriver', $order);

        $delivery = $order->delivery;

        abort_unless($delivery, 409, "Cette commande n'a pas de livreur affecté.");

        $service->release($delivery);

        return new OrderResource($order->refresh()->load(self::RELATIONS));
    }
}