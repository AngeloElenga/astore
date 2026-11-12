<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $products = Product::query()
            ->purchasable()
            ->with(['category', 'vendor:id,name,rating_average,rating_count', 'images'])
            ->when($request->query('category'), fn ($q, $id) => $q->where('category_id', $id))
            ->when($request->query('search'), fn ($q, $s) => $q->where('name', 'like', "%{$s}%"))
            ->when($request->query('currency'), fn ($q, $c) => $q->where('currency', strtoupper($c)))
            ->latest()
            ->paginate(12);

        return ProductResource::collection($products);
    }

    public function show(Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);

        $product->load(['category', 'vendor:id,name', 'images']);

        return new ProductResource($product);
    }
}