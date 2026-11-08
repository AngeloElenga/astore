<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'name'        => $this->name,
            'description' => $this->description,
            'price'       => (float) $this->price,
            'currency'    => $this->currency->value,
            'stock'       => $this->stock,
            'isActive'    => $this->is_active,
            'images'      => $this->whenLoaded('images', fn () => $this->images->map->url->all()),
            'category'    => new CategoryResource($this->whenLoaded('category')),
            'vendor'      => $this->whenLoaded('vendor', fn () => [
                'id'   => $this->vendor->id,
                'name' => $this->vendor->name,
            ]),
            'createdAt'   => $this->created_at?->toIso8601String(),
        ];
    }
}
