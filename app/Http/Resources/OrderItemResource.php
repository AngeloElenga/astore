<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id'        => $this->id,
            'productId' => $this->product_id,
            'name'      => $this->product_name,
            'quantity'  => $this->quantity,
            'unitPrice' => (float) $this->unit_price,
            'total'     => (float) $this->total,
        ];
    }
}
