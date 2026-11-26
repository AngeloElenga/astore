<?php

namespace App\Http\Resources;

use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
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
            'id' => $this->id,
            'orderNumber' => $this->order_number,
            'checkoutId' => $this->checkout_id,
            // Livraison groupée : un seul livreur pour les boutiques du panier, un seul code client
            'deliveryGroup' => $this->when($this->delivery_group !== null, fn () => $this->groupSummary($request)),
            'groupBuyCode' => $this->when($this->group_buy_id !== null, fn () => $this->groupBuy?->code),
            'groupHold' => (bool) $this->group_hold,
            'status' => $this->status->value,
            // Remise : livreur AStore, retrait en boutique ou livraison par la boutique
            'fulfillment' => $this->fulfillment ?? 'driver',
            'sizeClass' => $this->size_class ?? 'standard',
            'isDeposit' => (bool) $this->is_deposit,
            'balanceDue' => $this->balance_due !== null ? (float) $this->balance_due : null,
            'handedOverAt' => $this->handed_over_at?->toIso8601String(),
            // Devis : ce que la boutique propose (pour que le client choisisse)
            'fulfillmentOptions' => $this->whenLoaded('vendor', fn () => $this->vendor->relationLoaded('vendorProfile') && $this->vendor->vendorProfile
                ? [
                    'modes' => app(\App\Services\FulfillmentService::class)->modesFor($this->vendor->vendorProfile),
                    'vendorFee' => $this->vendor->vendorProfile->own_delivery_fee,
                ] : null),
            'currency' => $this->currency->value,
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            // Cadeau livré chez l'organisateur d'une liste : celui qui offre ne voit que la commune
            'deliveryAddress' => $this->isGiftBuyer($request) ? [
                'street' => null, 'district' => null, 'commune' => $this->delivery_commune, 'city' => $this->delivery_city,
                'postalCode' => null, 'country' => $this->delivery_country, 'location' => null,
            ] : [
                'street' => $this->delivery_street,
                'district' => $this->delivery_district,
                'commune' => $this->delivery_commune,
                'city' => $this->delivery_city,
                'postalCode' => $this->delivery_postal_code,
                'country' => $this->delivery_country,
                'location' => ($this->delivery_latitude !== null && $this->delivery_longitude !== null)
                    ? ['latitude' => $this->delivery_latitude, 'longitude' => $this->delivery_longitude]
                    : null,
            ],
            'distanceKm' => $this->distance_km,
            'subtotal' => (float) $this->subtotal,
            'deliveryFee' => (float) $this->delivery_fee,
            'serviceFee' => (float) $this->service_fee,
            'total' => (float) $this->total,
            'notes' => $this->notes,

            'vendor' => $this->whenLoaded('vendor', fn () => [
                'id' => $this->vendor->id,
                'name' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
            ]),

            'client' => $this->whenLoaded('client', fn () => [
                'id' => $this->client->id,
                'name' => $this->client->name,
                'phone' => $this->client->phone,
                'rating' => [
                    // ⚠️ On lit la note du CLIENT, pas celle du vendeur
                    'average' => $this->client->rating_average !== null ? (float) $this->client->rating_average : null,
                    'count' => (int) $this->client->rating_count,
                ],
            ]),

            'statusHistory' => $this->whenLoaded('statusHistory', fn () => $this->statusHistory
                ->map(fn ($h) => [
                    'status' => $h->status->value,
                    'note' => $h->note,
                    'at' => $h->created_at?->toIso8601String(),
                ])->values()),

            'driver' => $this->whenLoaded('driver', fn () => $this->driver ? [
                'id' => $this->driver->id,
                'name' => $this->driver->name,
                'phone' => $this->driver->phone,
                'rating' => [
                    // ⚠️ On lit la note du LIVREUR, pas celle du vendeur
                    'average' => $this->driver->rating_average !== null ? (float) $this->driver->rating_average : null,
                    'count' => (int) $this->driver->rating_count,
                ],
            ] : null),

            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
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

            // Bonus livreur : proposé (liste des courses) ou acquis (course acceptée)
            'bonus' => $this->when(
                $this->resource->getAttribute('bonus_quote') !== null || (float) $this->driver_bonus > 0,
                fn () => (float) $this->driver_bonus > 0
                    ? ['amount' => (float) $this->driver_bonus, 'reason' => $this->driver_bonus_reason, 'fixed' => true]
                    : ($this->resource->getAttribute('bonus_quote')['amount'] > 0 ? $this->resource->getAttribute('bonus_quote') + ['fixed' => false] : null)
            ),
            'passDiscount' => $this->when((float) $this->pass_discount_amount > 0, fn () => (float) $this->pass_discount_amount),
            // Cadeau livré chez l'organisateur d'une liste : le livreur et la boutique voient le destinataire
            'recipient' => $this->when($this->recipient_name !== null && ! $this->isGiftBuyer($request), fn () => [
                'name' => $this->recipient_name, 'phone' => $this->recipient_phone,
            ]),
            'isGift' => $this->when($this->gift_for_user_id !== null, true),

            'pickupDistanceKm' => $this->when(
                $this->resource->getAttribute('pickup_distance_km') !== null,
                fn () => $this->resource->getAttribute('pickup_distance_km')
            ),

            // Où le livreur doit récupérer la commande
            'pickup' => $this->whenLoaded('vendor', fn () => $this->vendor->relationLoaded('vendorProfile')
                && $this->vendor->vendorProfile
                    ? [
                        'businessName' => $this->vendor->vendorProfile->business_name,
                        'street' => $this->vendor->vendorProfile->street,
                        'district' => $this->vendor->vendorProfile->district,
                        'city' => $this->vendor->vendorProfile->city,
                        'instructions' => $this->vendor->vendorProfile->pickup_instructions,
                        'location' => [
                            'latitude' => $this->pickup_latitude,
                            'longitude' => $this->pickup_longitude,
                        ],
                    ]
                    : null),

            'delivery' => $this->whenLoaded('delivery', fn () => $this->delivery
                ? new DeliveryResource($this->delivery)
                : null),

            'paymentStatus' => $this->payment_status->value,
            'paymentCurrency' => $this->payment_currency?->value,
            'chargeAmount' => $this->charge_amount !== null ? (float) $this->charge_amount : null,

            // Visibles seulement par le vendeur de la commande et l'admin
            'commissionAmount' => $this->when($this->seenByStaff($request), (float) $this->commission_amount),
            'vendorNet' => $this->when($this->seenByStaff($request), (float) $this->subtotal
                - ($this->discount_funded_by === 'vendor' ? (float) $this->discount_amount : 0)
                - (float) $this->commission_amount
                // La boutique qui livre elle-même garde ses frais de livraison
                + (($this->fulfillment ?? 'driver') === 'vendor' ? (float) $this->delivery_fee : 0)),

            'discountAmount' => (float) $this->discount_amount,
            'discountFundedBy' => $this->discount_funded_by,

            'refundedAmount' => (float) $this->refunded_amount,

            // ✅ Une seule déclaration de driverEarning, avec arrondi à 2 décimales
            'driverEarning' => $this->when(
                $request->user() && ($request->user()->isAdmin() || $request->user()->hasRole(UserRole::Livreur)),
                fn () => round((float) $this->delivery_fee - (float) $this->delivery_commission_amount, 2)
            ),

            'traffic' => [
                'level' => $this->traffic_level,
                'source' => $this->eta_source,
            ],
        ];
    }

    private function seenByStaff(Request $request): bool
    {
        $user = $request->user();

        return $user && ($user->isAdmin() || (int) $user->id === (int) $this->vendor_id);
    }

    /** Les autres commandes du groupe (boutique, statut), sans montant ni code. */
    private function groupSummary(Request $request): array
    {
        $orders = $this->resource->relationLoaded('groupOrders')
            ? $this->resource->getRelation('groupOrders')
            : Order::where('delivery_group', $this->delivery_group)
                ->where('status', '!=', OrderStatus::Annulee->value)
                ->with('vendor.vendorProfile:id,user_id,business_name,street,district,city')->orderBy('id')->get();

        return [
            'size' => $orders->count(),
            'fees' => $orders->groupBy(fn ($o) => $o->currency->value)->map(fn ($g) => (float) $g->sum('delivery_fee'))->all(),
            // Pour le livreur : gain total de la course et espèces à encaisser, par devise
            'earnings' => $this->when($request->user() && ($request->user()->isAdmin() || $request->user()->hasRole(UserRole::Livreur)),
                fn () => $orders->groupBy(fn ($o) => $o->currency->value)
                    ->map(fn ($g) => round((float) $g->sum(fn ($o) => (float) $o->delivery_fee - (float) $o->delivery_commission_amount), 2))->all()),
            'cash' => $orders->filter(fn ($o) => $o->payment_status === OrderPaymentStatus::CashDue)
                ->groupBy(fn ($o) => ($o->payment_currency ?? $o->currency)->value)
                ->map(fn ($g) => round((float) $g->sum(fn ($o) => (float) ($o->charge_amount ?? $o->total)), 2))->all(),
            'orders' => $orders->map(fn ($o) => [
                'id' => $o->id,
                'orderNumber' => $o->order_number,
                'status' => $o->status->value,
                'shop' => $o->vendor?->vendorProfile?->business_name ?? $o->vendor?->name,
                'address' => trim(implode(', ', array_filter([$o->vendor?->vendorProfile?->street, $o->vendor?->vendorProfile?->district])), ', '),
                'location' => ['latitude' => $o->pickup_latitude, 'longitude' => $o->pickup_longitude],
            ])->values()->all(),
        ];
    }

    /** Celui qui offre un cadeau livré chez quelqu'un d'autre (il ne voit pas l'adresse de l'organisateur). */
    private function isGiftBuyer(Request $request): bool
    {
        $viewer = $request->user();

        return $this->gift_for_user_id !== null && $viewer !== null
            && (int) $viewer->id === (int) $this->client_id && (int) $viewer->id !== (int) $this->gift_for_user_id;
    }
}
