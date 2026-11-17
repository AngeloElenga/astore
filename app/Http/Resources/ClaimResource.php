<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ClaimResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'               => $this->id,
            'orderId'          => $this->order_id,
            'orderNumber'      => $this->order?->order_number,
            'status'           => $this->status,
            'reason'           => $this->reason,
            'description'      => $this->description,
            // Adresses de consultation privées (contrôlées par ClaimController::photo)
            'photos'           => collect($this->photos ?? [])->keys()->map(fn ($i) => "/claims/{$this->id}/photos/{$i}")->all(),
            'client'           => $this->whenLoaded('client', fn () => ['id' => $this->client->id, 'name' => $this->client->name]),
            'vendor'           => $this->whenLoaded('vendor', fn () => [
                'id'   => $this->vendor->id,
                'name' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
            ]),
            'vendorResponse'   => $this->vendor_response,
            'vendorRespondedAt'=> $this->vendor_responded_at?->toIso8601String(),
            'adminResponse'    => $this->admin_response,
            'resolvedAt'       => $this->resolved_at?->toIso8601String(),
            'createdAt'        => $this->created_at->toIso8601String(),
        ];
    }
}