<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Enums\UserRole;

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

            'vendor' => $this->whenLoaded('vendor', fn () => [
                'id'   => $this->vendor->id,
                'name' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
            ]),

            'client' => $this->whenLoaded('client', fn () => [
                'id'    => $this->client->id,
                'name'  => $this->client->name,
                'phone' => $this->client->phone,
                'rating' => [
                    // ⚠️ On lit la note du CLIENT, pas celle du vendeur
                    'average' => $this->client->rating_average !== null ? (float) $this->client->rating_average : null,
                    'count'   => (int) $this->client->rating_count,
                ],
            ]),

            'statusHistory' => $this->whenLoaded('statusHistory', fn () => $this->statusHistory
                ->map(fn ($h) => [
                    'status' => $h->status->value,
                    'note'   => $h->note,
                    'at'     => $h->created_at?->toIso8601String(),
                ])->values()),

            'driver' => $this->whenLoaded('driver', fn () => $this->driver ? [
                'id'    => $this->driver->id,
                'name'  => $this->driver->name,
                'phone' => $this->driver->phone,
                'rating' => [
                    // ⚠️ On lit la note du LIVREUR, pas celle du vendeur
                    'average' => $this->driver->rating_average !== null ? (float) $this->driver->rating_average : null,
                    'count'   => (int) $this->driver->rating_count,
                ],
            ] : null),

            'createdAt'    => $this->created_at?->toIso8601String(),
            'updatedAt'    => $this->updated_at?->toIso8601String(),
            'estimatedDelivery' => $this->estimated_delivery_at?->toIso8601String(),

            // Le code de confirmation n'est visible QUE par le client de la commande
            'deliveryCode' => $this->when(
                $request->user() && (int) $request->user()->id === (int) $this->client_id,
                $this->delivery_code
            ),

            'pickupCode' => $this->when($this->seenByStaff($request), $this->pickup_code),

            // Distance livreur → boutique (renseignée seulement dans la liste « disponibles »)
            'lockedReason' => $this->when(
                $this->resource->getAttribute('locked_reason') !== null,
                fn () => $this->resource->getAttribute('locked_reason')
            ),

            'pickupDistanceKm' => $this->when(
                $this->resource->getAttribute('pickup_distance_km') !== null,
                fn () => $this->resource->getAttribute('pickup_distance_km')
            ),

            // Où le livreur doit récupérer la commande
            'pickup' => $this->whenLoaded('vendor', fn () => $this->vendor->relationLoaded('vendorProfile')
                && $this->vendor->vendorProfile
                    ? [
                        'businessName' => $this->vendor->vendorProfile->business_name,
                        'street'       => $this->vendor->vendorProfile->street,
                        'district'     => $this->vendor->vendorProfile->district,
                        'city'         => $this->vendor->vendorProfile->city,
                        'location'     => [
                            'latitude'  => $this->pickup_latitude,
                            'longitude' => $this->pickup_longitude,
                        ],
                    ]
                    : null),

            'delivery' => $this->whenLoaded('delivery', fn () => $this->delivery
                ? new DeliveryResource($this->delivery)
                : null),

            'paymentStatus'   => $this->payment_status->value,
            'paymentCurrency' => $this->payment_currency?->value,
            'chargeAmount'    => $this->charge_amount !== null ? (float) $this->charge_amount : null,

            // Visibles seulement par le vendeur de la commande et l'admin
            'commissionAmount' => $this->when($this->seenByStaff($request), (float) $this->commission_amount),
            'vendorNet' => $this->when($this->seenByStaff($request), (float) $this->subtotal
                - ($this->discount_funded_by === 'vendor' ? (float) $this->discount_amount : 0)
                - (float) $this->commission_amount),
            
            'discountAmount'   => (float) $this->discount_amount,
            'discountFundedBy' => $this->discount_funded_by,

            'refundedAmount' => (float) $this->refunded_amount,

            // ✅ Une seule déclaration de driverEarning, avec arrondi à 2 décimales
            'driverEarning' => $this->when(
                $request->user() && ($request->user()->isAdmin() || $request->user()->hasRole(UserRole::Livreur)),
                fn () => round((float) $this->delivery_fee - (float) $this->delivery_commission_amount, 2)
            ),

            'traffic' => [
                'level'  => $this->traffic_level,
                'source' => $this->eta_source,
            ],
        ];
    }

    private function seenByStaff(Request $request): bool
    {
        $user = $request->user();

        return $user && ($user->isAdmin() || (int) $user->id === (int) $this->vendor_id);
    }
}