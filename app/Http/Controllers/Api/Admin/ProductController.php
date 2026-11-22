<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(['status' => ['nullable', Rule::in(['blocked', 'active', 'inactive', 'ai_flagged'])]]);

        $products = Product::query()
            ->with(['category', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'images'])
            ->when($request->query('search'), fn ($q, $s) => $q->where('name', 'like', '%' . addcslashes($s, '%_\\') . '%'))
            ->when($request->query('vendor_id'), fn ($q, $v) => $q->where('vendor_id', $v))
            ->when($request->query('category_id'), fn ($q, $v) => $q->where('category_id', $v))
            ->when($request->query('status') === 'blocked', fn ($q) => $q->whereNotNull('blocked_at'))
            ->when($request->query('status') === 'active', fn ($q) => $q->whereNull('blocked_at')->where('is_active', true))
            ->when($request->query('status') === 'inactive', fn ($q) => $q->where('is_active', false))
            ->when($request->query('status') === 'ai_flagged', fn ($q) => $q->whereNotNull('ai_flag'))
            ->latest('id')
            ->paginate(20);

        return ProductResource::collection($products);
    }

    public function block(Request $request, Product $product, Notifier $notifier)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:300']]);

        $product->forceFill(['blocked_at' => now(), 'blocked_reason' => $data['reason']])->save();
        $notifier->productModerated($product, true, $data['reason']);

        return new ProductResource($product->load(['category', 'images']));
    }

    public function unblock(Product $product, Notifier $notifier)
    {
        // Débloquer = l'équipe a vérifié : le signalement de l'IA est levé
        $product->forceFill(['blocked_at' => null, 'blocked_reason' => null, 'ai_flag' => null, 'ai_reason' => null, 'ai_confidence' => null])->save();
        $notifier->productModerated($product, false);

        return new ProductResource($product->load(['category', 'images']));
    }

    /** « Rien à signaler » : l'équipe lève le signalement de l'IA sans bloquer. */
    public function clearAiFlag(Product $product)
    {
        $product->forceFill(['ai_flag' => null, 'ai_reason' => null, 'ai_confidence' => null])->save();

        return new ProductResource($product->load(['category', 'images']));
    }

    public function destroy(Product $product, Notifier $notifier)
    {
        $product->delete();   // suppression douce : l'historique des commandes reste intact

        $notifier->notify(
            $product->vendor, 'product.deleted', 'Produit supprimé',
            "« {$product->name} » a été supprimé par l'administration.",
            ['productId' => $product->id],
        );

        return response()->noContent();
    }
}