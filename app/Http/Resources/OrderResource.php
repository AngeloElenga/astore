<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id'           => $this->id,
            'orderNumber'  => $this->order_number,
            'checkoutId'   => $this->checkout_id,
            'status'       => $this->status->value,
            'currency'     => $this->currency->value,
            'items'        => OrderItemResource::collection($this->whenLoaded('items')),
            'deliveryAddress' => [
                'street'     => $this->delivery_street,
                'district'   => $this->delivery_district,
                'city'       => $this->delivery_city,
                'postalCode' => $this->delivery_postal_code,
                'country'    => $this->delivery_country,
                'location'   => ($this->delivery_latitude !== null && $this->delivery_longitude !== null)
                    ? ['latitude' => $this->delivery_latitude, 'longitude' => $this->delivery_longitude]
                    : null,
            ],
            'distanceKm' => $this->distance_km,
            'subtotal'     => (float) $this->subtotal,
            'deliveryFee'  => (float) $this->delivery_fee,
            'serviceFee'   => (float) $this->service_fee,
            'total'        => (float) $this->total,
            'notes'        => $this->notes,
            'vendor'       => $this->whenLoaded('vendor', fn () => [
                'id'   => $this->vendor->id,
                'name' => $this->vendor->name,
            ]),
            'client' => $this->whenLoaded('client', fn () => [
                'id'    => $this->client->id,
                'name'  => $this->client->name,
                'phone' => $this->client->phone,
            ]),
            'statusHistory' => $this->whenLoaded('statusHistory', fn () => $this->statusHistory
                ->map(fn ($h) => [
                    'status' => $h->status->value,
                    'note'   => $h->note,
                    'at'     => $h->created_at?->toIso8601String(),
                ])->values()),
            'driver'       => $this->whenLoaded('driver', fn () => $this->driver ? [
                'id'    => $this->driver->id,
                'name'  => $this->driver->name,
                'phone' => $this->driver->phone,
            ] : null),
            'createdAt'    => $this->created_at?->toIso8601String(),
            'updatedAt'    => $this->updated_at?->toIso8601String(),
            'estimatedDelivery' => $this->estimated_delivery_at?->toIso8601String(),
        ];
    }
}
