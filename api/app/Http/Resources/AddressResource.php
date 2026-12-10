<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AddressResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'street' => $this->street,
            'district' => $this->district,
            'commune' => $this->commune,
            'city' => $this->city,
            'postalCode' => $this->postal_code,
            'country' => $this->country,
            'location' => ($this->latitude !== null && $this->longitude !== null)
                ? ['latitude' => $this->latitude, 'longitude' => $this->longitude]
                : null,
            'isDefault' => $this->is_default,
        ];
    }
}
