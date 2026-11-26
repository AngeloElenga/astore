<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CheckoutResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $payment = $this->relationLoaded('payments') ? $this->payments->sortByDesc('id')->first() : null;

        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'paymentMethod' => $this->payment_method->value,
            'paymentCurrency' => $this->payment_currency->value,
            'exchangeRate' => $this->exchange_rate !== null ? (float) $this->exchange_rate : null,
            'subtotal' => (float) $this->subtotal,
            'deliveryFee' => (float) $this->delivery_fee,
            'clientFee' => (float) $this->client_fee,
            'discount' => (float) $this->discount_amount,
            'promoCode' => $this->promoCode?->code,
            'total' => (float) $this->total,
            // Remise de l'abonnement livraison (dans la devise de paiement)
            'passDiscount' => max(0, round((float) $this->subtotal + (float) $this->delivery_fee + (float) $this->client_fee - (float) $this->discount_amount - (float) $this->total, 2)),
            'expiresAt' => $this->expires_at?->toIso8601String(),
            'paidAt' => $this->paid_at?->toIso8601String(),
            'payment' => $payment ? [
                'id' => $payment->id,
                'status' => $payment->status->value,
                'operator' => $payment->operator->value,
                'failureReason' => $payment->failure_reason,
            ] : null,
            'orders' => OrderResource::collection($this->whenLoaded('orders')),
        ];
    }
}
