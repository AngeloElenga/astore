<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FavoriteController extends Controller
{
    private const MAX = 200;

    /** Les favoris encore disponibles à la vente, les plus récents d'abord. */
    public function index(Request $request)
    {
        $products = $request->user()->favorites()
            ->purchasable()
            ->with(['category', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city,is_producer,production_place,verification_tier', 'images'])
            ->orderByPivot('created_at', 'desc')
            ->orderByDesc('products.id')
            ->paginate(12);

        return ProductResource::collection($products);
    }

    /** Les identifiants seuls : pour colorer les cœurs dans tout le catalogue. */
    public function ids(Request $request)
    {
        return response()->json([
            'ids' => DB::table('favorites')->where('user_id', $request->user()->id)->pluck('product_id'),
        ]);
    }

    public function store(Request $request, Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);

        $favorites = DB::table('favorites')->where('user_id', $request->user()->id);
        $already = (clone $favorites)->where('product_id', $product->id)->exists();

        abort_if(! $already && $favorites->count() >= self::MAX, 422, 'Vous avez atteint le maximum de '.self::MAX.' favoris.');

        $request->user()->favorites()->syncWithoutDetaching([$product->id]);

        return response()->noContent();
    }

    /** Par identifiant, pour pouvoir retirer aussi un produit qui n'est plus en vente. */
    public function destroy(Request $request, int $productId)
    {
        DB::table('favorites')->where('user_id', $request->user()->id)->where('product_id', $productId)->delete();

        return response()->noContent();
    }
}
