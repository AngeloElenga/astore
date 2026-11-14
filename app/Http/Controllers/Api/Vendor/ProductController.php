<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\StoreProductRequest;
use App\Http\Requests\Vendor\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\StockAlertService;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $products = $request->user()->products()
            ->with(['category', 'images'])
            ->latest()
            ->paginate(12);

        return ProductResource::collection($products);
    }

    public function store(StoreProductRequest $request)
    {
        // vendor_id est rempli automatiquement par la relation : jamais par la requête
        $product = $request->user()->products()->create($request->validated());

        return new ProductResource($product->load(['category', 'images']));
    }

    public function show(Product $product)
    {
        $this->authorize('view', $product);

        return new ProductResource($product->load(['category', 'images']));
    }

   public function update(UpdateProductRequest $request, Product $product, StockAlertService $alerts)
    {
        $previous = $product->stock;

        $product->update($request->validated());

        $alerts->restocked($product, $previous);

        return new ProductResource($product->load(['category', 'images']));
    }

    public function destroy(Product $product)
    {
        $this->authorize('delete', $product);

        $product->delete();

        return response()->noContent();
    }
}