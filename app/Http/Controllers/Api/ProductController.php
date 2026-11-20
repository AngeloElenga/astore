<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\EventRecorder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        if ($request->filled('currency')) {
            $request->merge(['currency' => strtoupper((string) $request->query('currency'))]);
        }

        $priceFilter = $request->filled('min_price') || $request->filled('max_price');

        $f = $request->validate([
            'search'     => ['nullable', 'string', 'max:100'],
            'category'   => ['nullable', 'string', 'max:80'],
            'vendor'     => ['nullable', 'integer'],
            'currency'   => [Rule::requiredIf($priceFilter), 'nullable', Rule::enum(Currency::class)],
            'min_price'  => ['nullable', 'numeric', 'min:0'],
            'max_price'  => ['nullable', 'numeric', 'min:0', 'gte:min_price'],
            'in_stock'   => ['nullable', 'boolean'],
            'on_sale'    => ['nullable', 'boolean'],
            'min_rating' => ['nullable', 'numeric', 'between:1,5'],
            'lat'        => ['nullable', 'required_with:lng', 'required_if:sort,nearest', 'numeric', 'between:-90,90'],
            'lng'        => ['nullable', 'required_with:lat', 'numeric', 'between:-180,180'],
            'radius_km'  => ['nullable', 'numeric', 'min:1', 'max:50'],
            'sort'       => ['nullable', Rule::in(['newest', 'price_asc', 'price_desc', 'rating', 'popular', 'nearest'])],
        ], [
            'currency.required' => 'Choisissez une devise pour filtrer par prix.',
        ]);

        $query = Product::query()
            ->purchasable()
            ->select('products.*')
            ->with(['category', 'variants', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'images']);

        // Chaque mot doit apparaître dans le nom, la description ou la catégorie
        if (! empty($f['search'])) {
            foreach (array_slice(preg_split('/\s+/', trim($f['search'])), 0, 5) as $word) {
                $like = '%' . addcslashes($word, '%_\\') . '%';

                $query->where(fn ($q) => $q
                    ->where('products.name', 'like', $like)
                    ->orWhere('products.description', 'like', $like)
                    ->orWhereHas('category', fn ($c) => $c->where('name', 'like', $like)));
            }
        }

        $query
            ->when($f['category'] ?? null, fn ($q, $v) => ctype_digit((string) $v)
                ? $q->where('products.category_id', $v)
                : $q->whereHas('category', fn ($c) => $c->where('slug', $v)))
            ->when($f['vendor'] ?? null, fn ($q, $v) => $q->where('products.vendor_id', $v))
            ->when($f['currency'] ?? null, fn ($q, $v) => $q->where('products.currency', $v))
            ->when(isset($f['min_price']), fn ($q) => $q->where('products.price', '>=', $f['min_price']))
            ->when(isset($f['max_price']), fn ($q) => $q->where('products.price', '<=', $f['max_price']))
            ->when($request->boolean('in_stock'), fn ($q) => $q->where('products.stock', '>', 0))
            // Produits en promotion en ce moment
            ->when($request->boolean('on_sale'), fn ($q) => $q->whereNotNull('products.sale_price')
                ->whereColumn('products.sale_price', '<', 'products.price')
                ->where(fn ($w) => $w->whereNull('products.sale_starts_at')->orWhere('products.sale_starts_at', '<=', now()))
                ->where(fn ($w) => $w->whereNull('products.sale_ends_at')->orWhere('products.sale_ends_at', '>', now())))
            ->when($f['min_rating'] ?? null, fn ($q, $v) => $q->where('products.rating_average', '>=', $v));

        // « Près de moi » : distance approchée, calculée en simple arithmétique (fonctionne sur MySQL comme sur SQLite)
        if (isset($f['lat'])) {
            $lat = (float) $f['lat'];
            $lng = (float) $f['lng'];
            $cos = cos(deg2rad($lat));

            $distance = '((vendor_profiles.latitude - ?) * (vendor_profiles.latitude - ?)'
                    . ' + ((vendor_profiles.longitude - ?) * ?) * ((vendor_profiles.longitude - ?) * ?))';
            $bindings = [$lat, $lat, $lng, $cos, $lng, $cos];

            $query->join('vendor_profiles', 'vendor_profiles.user_id', '=', 'products.vendor_id')
                ->selectRaw("{$distance} as distance_sq", $bindings);

            if (isset($f['radius_km'])) {
                $maxDistSq = ((float) $f['radius_km'] / 111.32) ** 2;
                $query->whereRaw("({$distance}) <= CAST(? AS DECIMAL(18,12))", [...$bindings, number_format($maxDistSq, 12, '.', '')]);
            }
        }

        match ($f['sort'] ?? 'newest') {
            'price_asc'  => $query->orderBy('products.currency')->orderBy('products.price'),
            'price_desc' => $query->orderBy('products.currency')->orderByDesc('products.price'),
            'rating'     => $query->orderByRaw('products.rating_average IS NULL')
                                ->orderByDesc('products.rating_average')
                                ->orderByDesc('products.reviews_count'),
            'popular'    => $query->withSum(['orderItems as sold' => fn ($q) => $q->whereHas(
                                    'order', fn ($o) => $o->where('status', OrderStatus::Livree->value)
                                )], 'quantity')
                                ->orderByDesc('sold'),
            'nearest'    => $query->orderBy('distance_sq'),
            default      => $query->orderByDesc('products.created_at')->orderByDesc('products.id'),
        };
        
        if (! empty($f['search']) && ($user = auth('sanctum')->user())) {
            app(EventRecorder::class)->record($user, 'search', null, $f['search']);
        }

        return ProductResource::collection($query->paginate(12)->withQueryString());
    }

    public function show(Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);

        if ($user = auth('sanctum')->user()) {
            app(EventRecorder::class)->record($user, 'view', $product);
        }

        $product->load(['category.attributeDefinitions', 'variants', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city', 'images']);

        return new ProductResource($product);
    }

    /**
     * Photo du produit en JPEG carré, pour l'aperçu WhatsApp / Facebook (ils ne lisent pas toujours le WebP).
     * Fabriquée une fois, puis gardée tant que le produit ne change pas.
     */
    public function shareImage(Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);

        $image = $product->images()->first();
        abort_unless($image, 404);

        $disk = \Illuminate\Support\Facades\Storage::disk('public');
        $path = "share/products/{$product->id}-{$image->id}.jpg";

        if (! $disk->exists($path)) {
            $source = (new \Intervention\Image\ImageManager(new \Intervention\Image\Drivers\Gd\Driver()))
                ->read($disk->path($image->path))
                ->cover(800, 800);
            $disk->put($path, (string) $source->toJpeg(82));
        }

        return response()->file($disk->path($path), [
            'Content-Type'  => 'image/jpeg',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
