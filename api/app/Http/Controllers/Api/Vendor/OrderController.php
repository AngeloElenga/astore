<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Enums\DeliveryStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CancelOrderRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\FailedDeliveryService;
use App\Services\FulfillmentService;
use App\Services\SettlementService;
use App\Services\OrderWorkflow;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    private const RELATIONS = ['items', 'client:id,name,phone,rating_average,rating_count', 'statusHistory', 'delivery.driver.driverProfile', 'vendor.vendorProfile'];

    public function index(Request $request)
    {
        $orders = Order::query()
            ->where('vendor_id', $request->user()->id)
            ->settled()   // jamais une commande non payée : le vendeur ne doit pas la préparer
            ->with(['items', 'client:id,name', 'driver:id,name,phone'])
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('search'), fn ($q, $s) => $q->where('order_number', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->latest()
            ->paginate(15);

        return OrderResource::collection($orders);
    }

    public function show(Order $order)
    {
        $this->authorize('view', $order);

        return new OrderResource($order->load(self::RELATIONS));
    }

    /** Bon de préparation à imprimer (liste à cocher, sans prix ni code de livraison). */
    public function pickingSlip(Order $order)
    {
        $this->authorize('view', $order);

        $order->load(['items', 'client:id,name', 'vendor.vendorProfile', 'checkout']);

        return Pdf::loadView('pdf.picking', ['order' => $order])
            ->download("preparation-{$order->order_number}.pdf");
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

    /** Le colis d'une livraison ratée est revenu : la commande est annulée, le stock remis, l'argent réparti. */
    public function returnReceived(Request $request, Order $order, OrderWorkflow $workflow)
    {
        abort_unless((int) $order->vendor_id === (int) $request->user()->id, 404);
        $delivery = $order->delivery()->where('status', DeliveryStatus::Retour->value)->first();
        abort_unless($delivery, 409, 'Aucun colis en retour pour cette commande.');

        $label = FailedDeliveryService::REASONS[$delivery->failure_reason]['label'] ?? 'Livraison impossible';
        $order = $workflow->transition($order, OrderStatus::Annulee, $request->user(), null, "Livraison ratée : {$label}. Colis rendu à la boutique.");

        return new OrderResource($order->load(self::RELATIONS));
    }

    /** Livraison par la boutique : elle part livrer. */
    public function ship(Request $request, Order $order, OrderWorkflow $workflow, FulfillmentService $fulfillment)
    {
        abort_unless((int) $order->vendor_id === (int) $request->user()->id, 404);

        return new OrderResource($fulfillment->ship($order, $request->user(), $workflow)->load(self::RELATIONS));
    }

    /** Retrait en boutique ou livraison par la boutique : remise au client avec son code. */
    public function handover(Request $request, Order $order, OrderWorkflow $workflow, FulfillmentService $fulfillment, SettlementService $settlement)
    {
        abort_unless((int) $order->vendor_id === (int) $request->user()->id, 404);
        $data = $request->validate(['code' => ['required', 'string', 'max:12']]);

        return new OrderResource($fulfillment->handover($order, $request->user(), $data['code'], $workflow, $settlement)->load(self::RELATIONS));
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
