<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class VendorProfileResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'businessName'        => $this->business_name,
            'businessDescription' => $this->business_description,
            'businessAddress'     => [
                'street'   => $this->street,
                'district' => $this->district,
                'city'     => $this->city,
                'location' => [
                    'latitude'  => $this->latitude,
                    'longitude' => $this->longitude,
                ],
            ],
            'isValidated' => (bool) $this->is_validated,
            'slogan'              => $this->slogan,
            'logo'                => $this->resource->logoUrl(),
            'banners'             => $this->resource->bannerUrls(),
            'openingHours'        => (object) ($this->opening_hours ?? []),
            'whatsapp'            => $this->whatsapp,
            'socials'             => (object) ($this->socials ?? []),
            'isTemporarilyClosed' => (bool) $this->is_temporarily_closed,
            'closedMessage'       => $this->closed_message,
        ];
    }
}
