<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockAlertController extends Controller
{
    private const MAX = 50;

    public function ids(Request $request)
    {
        return response()->json([
            'ids' => DB::table('stock_alerts')->where('user_id', $request->user()->id)->pluck('product_id'),
        ]);
    }

    public function store(Request $request, Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);
        abort_if($product->stock > 0, 409, 'Ce produit est déjà en stock.');

        $alerts = DB::table('stock_alerts')->where('user_id', $request->user()->id);

        abort_if($alerts->count() >= self::MAX, 422, 'Vous suivez déjà ' . self::MAX . ' produits.');

        DB::table('stock_alerts')->insertOrIgnore(['user_id' => $request->user()->id, 'product_id' => $product->id]);

        return response()->noContent();
    }

    public function destroy(Request $request, int $productId)
    {
        DB::table('stock_alerts')->where('user_id', $request->user()->id)->where('product_id', $productId)->delete();

        return response()->noContent();
    }
}