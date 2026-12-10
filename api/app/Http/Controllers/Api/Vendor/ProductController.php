<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\StoreProductRequest;
use App\Http\Requests\Vendor\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\Ai\ProductModerator;
use App\Services\ProductDetailsService;
use App\Services\StockAlertService;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status');

        $products = $request->user()->products()
            ->with(['category', 'images', 'variants'])
            ->when($request->query('search'), fn ($q, $s) => $q->where('name', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->when($status === 'active', fn ($q) => $q->where('is_active', true)->whereNull('blocked_at'))
            ->when($status === 'inactive', fn ($q) => $q->where('is_active', false))
            ->when($status === 'blocked', fn ($q) => $q->whereNotNull('blocked_at'))
            ->when($status === 'low_stock', fn ($q) => $q->whereRaw('stock <= COALESCE(low_stock_alert, ?)', [Product::DEFAULT_LOW_STOCK])->where(fn ($w) => $w->whereNull('low_stock_alert')->orWhere('low_stock_alert', '>', 0)))
            ->latest()
            ->paginate(12);

        return ProductResource::collection($products);
    }

    public function store(StoreProductRequest $request, ProductDetailsService $details)
    {
        $data = $request->safe()->except(['specs', 'variants']);
        $variants = $request->validated('variants') ?? [];
        $this->assertPlan($request->user()->id, $data, null);

        $product = DB::transaction(function () use ($request, $data, $variants, $details) {
            $data['specs'] = $details->cleanSpecs((int) $data['category_id'], $request->validated('specs'), $variants !== []);

            // vendor_id est rempli automatiquement par la relation : jamais par la requête
            $product = $request->user()->products()->create($data);
            $details->syncVariants($product, $variants);

            return $product;
        });

        return (new ProductResource($product->fresh()->load(['category.attributeDefinitions', 'images', 'variants'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Product $product)
    {
        $this->authorize('view', $product);

        return new ProductResource($product->load(['category.attributeDefinitions', 'images', 'variants']));
    }

    public function update(UpdateProductRequest $request, Product $product, StockAlertService $alerts, ProductDetailsService $details)
    {
        $previous = $product->stock;
        $data = $request->safe()->except(['specs', 'variants']);
        $this->assertPlan($request->user()->id, $data, $product);
        if (($data['is_active'] ?? false) && $product->plan_hidden_at) {
            $product->forceFill(['plan_hidden_at' => null]);   // remis en vente à la main
        }

        DB::transaction(function () use ($request, $product, $data, $details) {
            $categoryId = (int) ($data['category_id'] ?? $product->category_id);

            if ($request->has('specs') || isset($data['category_id'])) {
                $data['specs'] = $details->cleanSpecs($categoryId, $request->validated('specs') ?? $product->specs, false);
            }

            $product->update($data);

            if ($request->has('variants')) {
                $details->syncVariants($product, $request->validated('variants') ?? []);
            }
        });

        $alerts->restocked($product->refresh(), $previous);

        if (isset($data['name']) || isset($data['description'])) {
            ProductModerator::queue($product);   // texte modifié : relu par l'IA (si activée)
        }

        return new ProductResource($product->load(['category.attributeDefinitions', 'images', 'variants']));
    }

    public function destroy(Product $product)
    {
        $this->authorize('delete', $product);

        $product->delete();

        return response()->noContent();
    }

    /** Limites de la formule d'abonnement : nombre de produits en vente, négociation, achat groupé. */
    private function assertPlan(int $vendorId, array $data, ?Product $product): void
    {
        $plans = app(SubscriptionService::class);

        $activating = $product === null ? ($data['is_active'] ?? true) : (($data['is_active'] ?? false) && ! $product->is_active);
        if ($activating) {
            $plans->assertCanActivateProduct($vendorId, $product?->id);
        }
        if (! empty($data['negotiable']) && ! $product?->negotiable) {
            $plans->assertAllows($vendorId, 'price_offers');
        }
        if (! empty($data['group_price']) && $product?->group_price === null) {
            $plans->assertAllows($vendorId, 'group_buy');
        }
    }
}
