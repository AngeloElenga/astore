<?php

namespace App\Http\Controllers\Api\Driver;

use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\ConfirmDeliveryRequest;
use App\Http\Requests\Driver\PickupRequest;
use App\Http\Resources\DeliveryResource;
use App\Models\Delivery;
use App\Services\DeliveryService;
use Illuminate\Http\Request;

class DeliveryController extends Controller
{
    public const RELATIONS = [
        'driver.driverProfile',
        'order.items',
        'order.vendor.vendorProfile',
        'order.client:id,name,phone,rating_average,rating_count',
    ];

    public function index(Request $request)
    {
        $deliveries = $request->user()->driverDeliveries()
            ->with(self::RELATIONS)
            ->when($request->boolean('active'), fn ($q) => $q->active())
            ->latest()
            ->paginate(10);

        return DeliveryResource::collection($deliveries);
    }

    public function show(Delivery $delivery)
    {
        $this->authorize('view', $delivery);

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }

    public function pickup(PickupRequest $request, Delivery $delivery, DeliveryService $service)
    {
        $this->authorize('update', $delivery);

        $delivery = $service->pickup($request->user(), $delivery, $request->validated('code'));

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }

    public function arrived(Delivery $delivery, DeliveryService $service)
    {
        $this->authorize('update', $delivery);

        return new DeliveryResource($service->arrived($delivery)->load(self::RELATIONS));
    }

    public function confirm(ConfirmDeliveryRequest $request, Delivery $delivery, DeliveryService $service)
    {
        $delivery = $service->confirm($request->user(), $delivery, $request->validated('code'));

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }

    public function release(Delivery $delivery, DeliveryService $service)
    {
        $this->authorize('update', $delivery);

        $service->release($delivery);

        return response()->noContent();
    }
}