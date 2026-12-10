<?php

namespace App\Http\Controllers\Api\Driver;

use App\Enums\DeliveryStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\ConfirmDeliveryRequest;
use App\Http\Requests\Driver\PickupRequest;
use App\Http\Resources\DeliveryResource;
use App\Models\Delivery;
use App\Services\DeliveryService;
use App\Services\FailedDeliveryService;
use App\Services\ImageService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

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
            // « En cours » comprend aussi les colis à rapporter à la boutique après une livraison ratée
            ->when($request->boolean('active'), fn ($q) => $q->where(fn ($w) => $w->active()->orWhere('status', DeliveryStatus::Retour->value)))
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
        $delivery = $service->confirm($request->user(), $delivery, $request->validated('code'),
            $request->validated('latitude'), $request->validated('longitude'));

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }

    /** Livraison impossible (client absent, refus, mauvaise adresse) : le colis retourne à la boutique. */
    public function fail(Request $request, Delivery $delivery, FailedDeliveryService $failures)
    {
        $this->authorize('update', $delivery);

        $data = $request->validate([
            'reason' => ['required', Rule::in(array_keys(FailedDeliveryService::REASONS))],
            'note' => ['nullable', 'string', 'max:300'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $delivery = $failures->report($request->user(), $delivery, $data['reason'], $data['note'] ?? null,
            isset($data['latitude']) ? (float) $data['latitude'] : null, isset($data['longitude']) ? (float) $data['longitude'] : null);

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }

    public function release(Delivery $delivery, DeliveryService $service)
    {
        $this->authorize('update', $delivery);

        $service->release($delivery);

        return response()->noContent();
    }

    public function proof(Request $request, Delivery $delivery, ImageService $images)
    {
        $this->authorize('update', $delivery);

        $request->validate(['photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:8192']]);

        $allowed = in_array($delivery->status, [DeliveryStatus::EnCours, DeliveryStatus::Arrivee], true)
            || ($delivery->status === DeliveryStatus::Confirmee && $delivery->completed_at?->gt(now()->subHour()));

        abort_unless($allowed, 409, 'On ne peut plus ajouter de photo à cette livraison.');

        if ($delivery->proof_photo_path) {
            Storage::disk('local')->delete($delivery->proof_photo_path);
        }

        $delivery->update([
            'proof_photo_path' => $images->storePrivate($request->file('photo'), "proofs/{$delivery->id}"),
            'proof_uploaded_at' => now(),
        ]);

        return new DeliveryResource($delivery->load(self::RELATIONS));
    }
}
