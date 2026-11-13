<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use App\Models\UserEvent;

class EventRecorder
{
    public function record(User $user, string $type, ?Product $product = null, ?string $query = null): void
    {
        // Ne pas compter dix fois le même produit regardé en quelques minutes
        if ($type === 'view' && $product && UserEvent::where('user_id', $user->id)
                ->where('type', 'view')
                ->where('product_id', $product->id)
                ->where('created_at', '>=', now()->subMinutes(10))
                ->exists()) {
            return;
        }

        UserEvent::create([
            'user_id'     => $user->id,
            'type'        => $type,
            'product_id'  => $product?->id,
            'category_id' => $product?->category_id,
            'query'       => $query !== null ? mb_substr(trim($query), 0, 100) : null,
        ]);
    }
}