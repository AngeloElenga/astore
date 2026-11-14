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
            'vendor' => $this->whenLoaded('vendor', fn () => [
                'id'     => $this->vendor->id,
                // Le nom de la boutique, ou celui du compte si le profil boutique n'existe pas encore
                'name'   => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
                'rating' => [
                    'average' => $this->vendor->rating_average !== null ? (float) $this->vendor->rating_average : null,
                    'count'   => (int) $this->vendor->rating_count,
                ],
            ]),
            'createdAt'   => $this->created_at?->toIso8601String(),

            'rating' => [
                'average' => $this->rating_average !== null ? (float) $this->rating_average : null,
                'count'   => (int) $this->reviews_count,
            ],

            'thumbnails'    => $this->whenLoaded('images', fn () => $this->images->map->thumb_url->all()),
            'blocked'       => $this->blocked_at !== null,
            'blockedReason' => $this->when(
                $request->user() && ($request->user()->isAdmin() || (int) $request->user()->id === (int) $this->vendor_id),
                $this->blocked_reason
            ),
            'distanceKm'    => $this->when(
                $this->resource->getAttribute('distance_sq') !== null,
                fn () => round(sqrt((float) $this->resource->getAttribute('distance_sq')) * 111.32, 1)
            ),
            'gallery' => $this->whenLoaded('images', fn () => $this->images
                ->map(fn ($image) => ['id' => $image->id, 'url' => $image->thumb_url])
                ->values()->all()),
        ];
    }
}
