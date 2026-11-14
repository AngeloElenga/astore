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