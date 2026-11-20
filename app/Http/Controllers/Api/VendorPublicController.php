<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\Rating;
use App\Models\User;
use App\Services\StockAlertService;
use Illuminate\Support\Str;

class VendorPublicController extends Controller
{
    public function show(User $user)
    {
        $profile = $user->vendorProfile;

        abort_unless(
            $user->role === UserRole::Vendeur && $user->is_active && $profile?->is_validated,
            404
        );

        // Seuls les commentaires des clients sont publics
        $reviews = Rating::with('rater:id,name')
            ->where('ratee_id', $user->id)
            ->where('is_hidden', false)
            ->whereNotNull('comment')
            ->whereHas('rater', fn ($q) => $q->where('role', UserRole::Client->value))
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (Rating $r) => [
                'score'     => $r->score,
                'comment'   => $r->comment,
                'author'    => Str::before($r->rater->name, ' '),
                'createdAt' => $r->created_at->toIso8601String(),
            ]);

        return response()->json([
            'id'            => $user->id,
            'businessName'  => $profile->business_name,
            'description'   => $profile->business_description,
            'city'          => $profile->city,
            'district'      => $profile->district,
            'rating'        => [
                'average' => $user->rating_average !== null ? (float) $user->rating_average : null,
                'count'   => (int) $user->rating_count,
            ],
            'productsCount' => Product::purchasable()->where('vendor_id', $user->id)->count(),
            'reviews'       => $reviews,
            // Vitrine
            'slogan'              => $profile->slogan,
            'logo'                => $profile->logoUrl(),
            'banners'             => $profile->bannerUrls(),
            'openingHours'        => (object) ($profile->opening_hours ?? []),
            'isOpenNow'           => $profile->isOpenNow(),
            'isTemporarilyClosed' => (bool) $profile->is_temporarily_closed,
            'closedMessage'       => $profile->closed_message,
            'whatsapp'            => $profile->whatsapp,
            'socials'             => (object) ($profile->socials ?? []),
            'street'              => $profile->street,
            'location'            => $profile->latitude !== null ? ['latitude' => $profile->latitude, 'longitude' => $profile->longitude] : null,
            'memberSince'         => $user->created_at?->toIso8601String(),
            'deliveredOrders'     => \App\Models\Order::where('vendor_id', $user->id)->where('status', \App\Enums\OrderStatus::Livree->value)->count(),
            // Rayons de la boutique, pour filtrer ses produits
            'categories'          => \App\Models\Category::query()
                ->whereHas('products', fn ($q) => $q->purchasable()->where('vendor_id', $user->id))
                ->withCount(['products as count' => fn ($q) => $q->purchasable()->where('vendor_id', $user->id)])
                ->orderBy('name')->get(['id', 'name', 'slug'])
                ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'count' => (int) $c->count])->values(),
            'onSaleCount'         => Product::purchasable()->where('vendor_id', $user->id)
                ->whereNotNull('sale_price')
                ->where(fn ($q) => $q->whereNull('sale_starts_at')->orWhere('sale_starts_at', '<=', now()))
                ->where(fn ($q) => $q->whereNull('sale_ends_at')->orWhere('sale_ends_at', '>', now()))
                ->count(),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product, StockAlertService $alerts)
    {
        $previous = $product->stock;

        $product->update($request->validated());

        $alerts->restocked($product, $previous);

        return new ProductResource($product->load(['category', 'images']));
    }
}