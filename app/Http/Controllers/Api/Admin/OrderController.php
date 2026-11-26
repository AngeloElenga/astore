<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Currency;
use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CancelOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Services\FailedDeliveryService;
use App\Services\OrderWorkflow;
use App\Support\AdminLimits;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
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
        'vendor.vendorProfile:id,user_id,business_name,street,district,city,latitude,longitude',
    ];

    public function index(Request $request)
    {
        $this->authorize('viewAny', Order::class);

        $request->validate([
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'currency' => ['nullable', Rule::enum(Currency::class)],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $orders = Order::query()
            ->with(['items', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city,latitude,longitude', 'client:id,name,phone,rating_average,rating_count', 'driver:id,name,phone,rating_average,rating_count'])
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

    /** Le colis d'une livraison ratée est revenu : la commande est annulée, le stock remis, l'argent réparti. */
    public function returnReceived(Request $request, Order $order, OrderWorkflow $workflow)
    {

        $delivery = $order->delivery()->where('status', DeliveryStatus::Retour->value)->first();
        abort_unless($delivery, 409, 'Aucun colis en retour pour cette commande.');

        $label = FailedDeliveryService::REASONS[$delivery->failure_reason]['label'] ?? 'Livraison impossible';
        $order = $workflow->transition($order, OrderStatus::Annulee, $request->user(), null, "Livraison ratée : {$label}. Colis rendu à la boutique.");

        return new OrderResource($order->load(self::RELATIONS));
    }

    /** Colis perdu ou abîmé pendant la livraison : client remboursé, boutique indemnisée, retenue possible sur la caution. */
    public function declareLost(Request $request, Order $order, OrderWorkflow $workflow, FailedDeliveryService $failures)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:300'],
            'deduct_from_deposit' => ['nullable', 'numeric', 'min:0'],
        ]);
        abort_unless($order->status === OrderStatus::EnLivraison, 409, 'Seule une commande en cours de livraison peut être déclarée perdue.');

        $deduct = (int) round(((float) ($data['deduct_from_deposit'] ?? 0)) * 100);
        if ($deduct > 0) {
            abort_unless($request->user()->adminCan('finance.manage'), 403, 'Retenir sur une caution demande le droit « Finances ».');
            AdminLimits::assertCanMove($request->user(), $deduct / 100, $order->payment_currency ?? $order->currency);
        }

        $order = DB::transaction(function () use ($order, $workflow, $failures, $request, $data, $deduct) {
            $order = $workflow->transition($order, OrderStatus::Annulee, $request->user(), null, "Colis perdu ou abîmé : {$data['reason']}");
            $failures->declareLost($order, $request->user(), $data['reason'], $deduct);

            return $order;
        });

        return new OrderResource($order->load(self::RELATIONS));
    }

    /** Retire le livreur d'une livraison pas encore récupérée : la commande retourne dans la liste. */
    public function unassignDriver(Order $order, DeliveryService $service)
    {
        $this->authorize('unassignDriver', $order);

        $delivery = $order->delivery;

        abort_unless($delivery, 409, "Cette commande n'a pas de livreur affecté.");

        $service->release($delivery, byAdmin: true);

        return new OrderResource($order->refresh()->load(self::RELATIONS));
    }
}
