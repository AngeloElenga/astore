<?php

namespace App\Http\Controllers\Api\Driver;

use App\Enums\OrderStatus;
use App\Events\DriverMoved;
use App\Http\Controllers\Controller;
use App\Http\Requests\Driver\UpdateAvailabilityRequest;
use App\Http\Requests\Driver\UpdateLocationRequest;
use App\Http\Resources\DriverProfileResource;
use App\Models\Delivery;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Support\Realtime;

class AvailabilityController extends Controller
{
    public function update(UpdateAvailabilityRequest $request)
    {
        $user = $request->user();
        $profile = $user->driverProfile;
        $online = $request->boolean('is_available');

        // On ne quitte pas le service avec une livraison en cours
        if (! $online && Delivery::where('driver_id', $user->id)->active()->exists()) {
            abort(409, 'Terminez vos livraisons en cours avant de vous mettre hors ligne.');
        }

        $profile->forceFill(['is_available' => $online]);

        if ($request->filled('latitude')) {
            $profile->forceFill([
                'current_latitude' => $request->input('latitude'),
                'current_longitude' => $request->input('longitude'),
                'location_updated_at' => now(),
            ]);
        }

        $profile->save();

        return new DriverProfileResource($profile);
    }

    public function updateLocation(UpdateLocationRequest $request, DeliveryService $deliveries)
    {
        $request->user()->driverProfile->forceFill([
            'current_latitude' => $request->input('latitude'),
            'current_longitude' => $request->input('longitude'),
            'location_updated_at' => now(),
        ])->save();

        $deliveries->refreshEtas($request->user(), (float) $request->input('latitude'), (float) $request->input('longitude'));

        // Temps réel : le client et le vendeur voient le livreur avancer (vers la boutique, puis vers le client)
        Order::query()
            ->where('driver_id', $request->user()->id)
            ->whereIn('status', [OrderStatus::Prete->value, OrderStatus::EnLivraison->value])
            ->get(['id', 'estimated_delivery_at'])
            ->each(fn ($order) => Realtime::send(new DriverMoved(
                $order->id,
                (float) $request->input('latitude'),
                (float) $request->input('longitude'),
                $order->estimated_delivery_at?->toIso8601String(),
            )));

        return response()->noContent();
    }
}
