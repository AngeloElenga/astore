<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Models\UserEvent;
use App\Support\Cities;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class HomeFeed
{
    private const LIMIT = 12;

    private const WITH = ['category', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city,is_producer,production_place,verification_tier', 'images'];

    /** Les plus vendus des 30 derniers jours, complétés par les mieux notés. */
    public function popular(): Collection
    {
        $ids = Cache::remember('home.popular', 600, fn () => OrderItem::query()->toBase()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', OrderStatus::Livree->value)
            ->where('orders.created_at', '>=', now()->subDays(30))
            ->selectRaw('order_items.product_id, SUM(order_items.quantity) as sold')
            ->groupBy('order_items.product_id')
            ->orderByDesc('sold')
            ->limit(50)
            ->pluck('product_id')
            ->all());

        $products = $this->load($ids);

        if ($products->count() < self::LIMIT) {
            $products = $products->concat(
                Product::purchasable()->inCity(Cities::requested())->with(self::WITH)
                    ->whereNotIn('products.id', $products->pluck('id'))
                    ->orderByRaw('products.rating_average IS NULL')
                    ->orderByDesc('products.rating_average')
                    ->orderByDesc('products.id')
                    ->limit(self::LIMIT - $products->count())
                    ->get()
            );
        }

        return $products->values();
    }

    public function forYou(User $user): Collection
    {
        $scores = [];
        $add = function (int $categoryId, int $points) use (&$scores) {
            $scores[$categoryId] = ($scores[$categoryId] ?? 0) + $points;
        };

        foreach ($user->preferredCategories()->pluck('categories.id') as $id) {
            $add((int) $id, 3);
        }

        $events = UserEvent::query()->toBase()
            ->where('user_id', $user->id)
            ->where('created_at', '>=', now()->subDays(30))
            ->whereNotNull('category_id')
            ->selectRaw("category_id, SUM(CASE WHEN type = 'cart_add' THEN 2 WHEN type = 'view' THEN 1 ELSE 0 END) as score")
            ->groupBy('category_id')
            ->pluck('score', 'category_id');

        foreach ($events as $id => $score) {
            $add((int) $id, (int) $score);
        }

        $bought = OrderItem::query()->toBase()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->where('orders.client_id', $user->id)
            ->where('orders.status', OrderStatus::Livree->value)
            ->selectRaw('products.category_id, COUNT(*) as n')
            ->groupBy('products.category_id')
            ->pluck('n', 'category_id');

        foreach ($bought as $id => $count) {
            $add((int) $id, 3 * (int) $count);
        }

        $scores = array_filter($scores);

        if ($scores === []) {
            return collect();
        }

        arsort($scores);
        $categories = array_slice(array_keys($scores), 0, 5);

        $recentlyBought = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.client_id', $user->id)
            ->where('orders.created_at', '>=', now()->subDays(30))
            ->pluck('order_items.product_id');

        return Product::purchasable()->inCity(Cities::requested())->with(self::WITH)
            ->whereIn('products.category_id', $categories)
            ->whereNotIn('products.id', $recentlyBought)
            ->orderByRaw('products.rating_average IS NULL')
            ->orderByDesc('products.rating_average')
            ->orderByDesc('products.id')
            ->limit(self::LIMIT)
            ->get()
            ->sortBy(fn (Product $p) => array_search($p->category_id, $categories))   // catégorie la plus forte d'abord
            ->values();
    }

    public function recentlyViewed(User $user): Collection
    {
        $ids = UserEvent::query()->toBase()
            ->where('user_id', $user->id)
            ->where('type', 'view')
            ->whereNotNull('product_id')
            ->selectRaw('product_id, MAX(id) as last_seen')
            ->groupBy('product_id')
            ->orderByDesc('last_seen')
            ->limit(20)
            ->pluck('product_id')
            ->all();

        return $this->load($ids, 10);
    }

    public function nearby(float $lat, float $lng, float $radiusKm = 5): Collection
    {
        $cos = cos(deg2rad($lat));
        $distance = '((vendor_profiles.latitude - ?) * (vendor_profiles.latitude - ?)'
                  .' + ((vendor_profiles.longitude - ?) * ?) * ((vendor_profiles.longitude - ?) * ?))';
        $bindings = [$lat, $lat, $lng, $cos, $lng, $cos];

        return Product::purchasable()->inCity(Cities::requested())
            ->select('products.*')
            ->with(self::WITH)
            ->join('vendor_profiles', 'vendor_profiles.user_id', '=', 'products.vendor_id')
            ->selectRaw("{$distance} as distance_sq", $bindings)
            ->whereRaw("({$distance}) <= CAST(? AS DECIMAL(18,12))", [...$bindings, number_format(($radiusKm / 111.32) ** 2, 12, '.', '')])
            ->orderBy('distance_sq')
            ->limit(self::LIMIT)
            ->get();
    }

    /** Produits encore commandables, dans l'ordre des identifiants donnés. */
    private function load(array $ids, int $limit = self::LIMIT): Collection
    {
        if ($ids === []) {
            return collect();
        }

        $products = Product::purchasable()->inCity(Cities::requested())->with(self::WITH)->whereIn('products.id', $ids)->get()->keyBy('id');

        return collect($ids)->map(fn ($id) => $products->get($id))->filter()->take($limit)->values();
    }
}
