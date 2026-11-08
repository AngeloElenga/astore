<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\UploadProductImagesRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ProductImageController extends Controller
{
    private const MAX_IMAGES = 5;

    public function store(UploadProductImagesRequest $request, Product $product)
    {
        $files = $request->file('images');

        if ($product->images()->count() + count($files) > self::MAX_IMAGES) {
            throw ValidationException::withMessages([
                'images' => ['Maximum ' . self::MAX_IMAGES . ' images par produit.'],
            ]);
        }

        $position = $product->images()->max('position') ?? -1;

        foreach ($files as $file) {
            $product->images()->create([
                'path'     => $file->store("products/{$product->id}", 'public'),
                'position' => ++$position,
            ]);
        }

        return (new ProductResource($product->load(['category', 'images'])))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Product $product, ProductImage $image)
    {
        $this->authorize('update', $product);

        Storage::disk('public')->delete($image->path);
        $image->delete();

        return response()->noContent();
    }
}