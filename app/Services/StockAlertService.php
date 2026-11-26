<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class StockAlertService
{
    public function __construct(private Notifier $notifier) {}

    /** À appeler après tout changement de stock : prévient les clients si le produit redevient disponible. */
    public function restocked(Product $product, int $previousStock): void
    {
        if ($previousStock > 0 || $product->stock <= 0) {
            return;
        }

        // Produit masqué (désactivé, bloqué, vendeur non validé) : on garde les alertes pour plus tard
        if (! Product::purchasable()->whereKey($product->id)->exists()) {
            return;
        }

        $userIds = DB::table('stock_alerts')->where('product_id', $product->id)->pluck('user_id');

        if ($userIds->isEmpty()) {
            return;
        }

        foreach (User::whereIn('id', $userIds)->where('is_active', true)->get() as $user) {
            $this->notifier->notify(
                $user, 'stock.back', 'De retour en stock',
                "« {$product->name} » est de nouveau disponible.",
                ['productId' => $product->id],
            );
        }

        // Une alerte ne sert qu'une fois
        DB::table('stock_alerts')->where('product_id', $product->id)->delete();
    }
}
