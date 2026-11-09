<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DriverProfileResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'vehicleType'     => $this->vehicle_type->value,
            'licensePlate'    => $this->license_plate,
            'isValidated'     => $this->is_validated,
            'isAvailable'     => $this->is_available,
            'currentLocation' => ($this->current_latitude !== null && $this->current_longitude !== null)
                ? ['latitude' => $this->current_latitude, 'longitude' => $this->current_longitude]
                : null,
        ];
    }
}
