<?php

namespace App\Http\Resources;

use App\Enums\DeliveryStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DeliveryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $active = in_array($this->status, DeliveryStatus::active(), true);

        return [
            'id'          => $this->id,
            'status'      => $this->status->value,
            'acceptedAt'  => $this->accepted_at?->toIso8601String(),
            'startedAt'   => $this->started_at?->toIso8601String(),
            'arrivedAt'   => $this->arrived_at?->toIso8601String(),
            'completedAt' => $this->completed_at?->toIso8601String(),
            'hasProofPhoto' => $this->proof_photo_path !== null,
            // Livraison ratée et contrôle de remise
            'failureReason' => $this->failure_reason,
            'failureLabel'  => $this->failure_reason ? (\App\Services\FailedDeliveryService::REASONS[$this->failure_reason]['label'] ?? $this->failure_reason) : null,
            'failureNote'   => $this->failure_note,
            'failedAt'      => $this->failed_at?->toIso8601String(),
            'returnedAt'    => $this->returned_at?->toIso8601String(),
            'handoverDistanceM' => $this->handover_distance_m,
            'handoverFlagged'   => (bool) $this->handover_flagged,
            'pushEnabled' => (bool) $this->push_enabled,

            'driver' => $this->whenLoaded('driver', fn () => [
                'id'          => $this->driver->id,
                'name'        => $this->driver->name,
                'phone'       => $this->driver->phone,
                'vehicleType' => $this->driver->driverProfile?->vehicle_type?->value,
            ]),

            // La position du livreur n'est visible que pendant la livraison
            'currentLocation' => $this->when(
                $active && $this->relationLoaded('driver') && $this->driver?->relationLoaded('driverProfile'),
                function () {
                    $profile = $this->driver->driverProfile;

                    return ($profile && $profile->current_latitude !== null)
                        ? [
                            'latitude'  => $profile->current_latitude,
                            'longitude' => $profile->current_longitude,
                            'updatedAt' => $profile->location_updated_at?->toIso8601String(),
                        ]
                        : null;
                }
            ),

            'order' => new OrderResource($this->whenLoaded('order')),
        ];
    }
}