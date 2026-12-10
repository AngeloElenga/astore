<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\EventRecorder;
use App\Services\ExchangeRateService;
use App\Services\SearchCorrector;
use App\Support\Cities;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        foreach (['currency', 'price_currency'] as $key) {
            if ($request->filled($key)) {
                $request->merge([$key => strtoupper((string) $request->query($key))]);
            }
        }

        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:80'],
            'vendor' => ['nullable', 'integer'],
            'currency' => ['nullable', Rule::enum(Currency::class)],         // seulement les produits vendus dans cette devise
            'price_currency' => ['nullable', Rule::enum(Currency::class)],     // devise des prix min / max saisis
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => array_values(array_filter(['nullable', 'numeric', 'min:0', $request->filled('min_price') ? 'gte:min_price' : null])),
            'in_stock' => ['nullable', 'boolean'],
            'on_sale' => ['nullable', 'boolean'],
            'producer' => ['nullable', 'boolean'],   // « Direct producteur »
            'min_rating' => ['nullable', 'numeric', 'between:1,5'],
            'lat' => ['nullable', 'required_with:lng', 'required_if:sort,nearest', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'required_with:lat', 'numeric', 'between:-180,180'],
            'radius_km' => ['nullable', 'numeric', 'min:1', 'max:50'],
            'sort' => ['nullable', Rule::in(['newest', 'price_asc', 'price_desc', 'rating', 'popular', 'nearest'])],
        ]);

        // Prix comparables entre boutiques en dollars et en francs : tout est ramené en dollars au taux du jour
        $rate = (float) (app(ExchangeRateService::class)->current()?->rate ?? 0);
        $now = now()->toDateTimeString();
        $effective = '(CASE WHEN products.sale_price IS NOT NULL AND products.sale_price < products.price'
            .' AND (products.sale_starts_at IS NULL OR products.sale_starts_at <= ?)'
            .' AND (products.sale_ends_at IS NULL OR products.sale_ends_at > ?)'
            .' THEN products.sale_price ELSE products.price END)';
        $usd = $rate > 0 ? "(CASE WHEN products.currency = 'CDF' THEN {$effective} / CAST(? AS DECIMAL(18,6)) ELSE {$effective} END)" : null;
        $usdBindings = [$now, $now, $rate, $now, $now];
        $unit = $f['price_currency'] ?? $f['currency'] ?? 'USD';
        $toUsd = fn ($v) => $unit === 'CDF' ? (float) $v / max($rate, 1) : (float) $v;

        $query = Product::query()
            ->purchasable()
            ->inCity(Cities::requested($request))   // plusieurs villes ouvertes : les boutiques de la ville choisie
            ->select('products.*')
            ->with(['category', 'variants', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city,is_producer,production_place,verification_tier', 'images']);

        $query
            ->when($f['category'] ?? null, fn ($q, $v) => ctype_digit((string) $v)
                ? $q->where('products.category_id', $v)
                : $q->whereHas('category', fn ($c) => $c->where('slug', $v)))
            ->when($f['vendor'] ?? null, fn ($q, $v) => $q->where('products.vendor_id', $v))
            ->when($f['currency'] ?? null, fn ($q, $v) => $q->where('products.currency', $v))
            ->when(isset($f['min_price']), fn ($q) => $usd
                ? $q->whereRaw("{$usd} >= CAST(? AS DECIMAL(18,6))", [...$usdBindings, $toUsd($f['min_price'])])
                : $q->where('products.currency', $unit)->where('products.price', '>=', $f['min_price']))
            ->when(isset($f['max_price']), fn ($q) => $usd
                ? $q->whereRaw("{$usd} <= CAST(? AS DECIMAL(18,6))", [...$usdBindings, $toUsd($f['max_price'])])
                : $q->where('products.currency', $unit)->where('products.price', '<=', $f['max_price']))
            ->when($request->boolean('in_stock'), fn ($q) => $q->where('products.stock', '>', 0))
            // Produits en promotion en ce moment
            ->when($request->boolean('on_sale'), fn ($q) => $q->whereNotNull('products.sale_price')
                ->whereColumn('products.sale_price', '<', 'products.price')
                ->where(fn ($w) => $w->whereNull('products.sale_starts_at')->orWhere('products.sale_starts_at', '<=', now()))
                ->where(fn ($w) => $w->whereNull('products.sale_ends_at')->orWhere('products.sale_ends_at', '>', now())))
            ->when($request->boolean('producer'), fn ($q) => $q->whereHas('vendor.vendorProfile', fn ($p) => $p->where('is_producer', true)))
            ->when($f['min_rating'] ?? null, fn ($q, $v) => $q->where('products.rating_average', '>=', $v));

        // « Près de moi » : distance approchée, calculée en simple arithmétique (fonctionne sur MySQL comme sur SQLite)
        if (isset($f['lat'])) {
            $lat = (float) $f['lat'];
            $lng = (float) $f['lng'];
            $cos = cos(deg2rad($lat));

            $distance = '((vendor_profiles.latitude - ?) * (vendor_profiles.latitude - ?)'
                    .' + ((vendor_profiles.longitude - ?) * ?) * ((vendor_profiles.longitude - ?) * ?))';
            $bindings = [$lat, $lat, $lng, $cos, $lng, $cos];

            $query->join('vendor_profiles', 'vendor_profiles.user_id', '=', 'products.vendor_id')
                ->selectRaw("{$distance} as distance_sq", $bindings);

            if (isset($f['radius_km'])) {
                $maxDistSq = ((float) $f['radius_km'] / 111.32) ** 2;
                $query->whereRaw("({$distance}) <= CAST(? AS DECIMAL(18,12))", [...$bindings, number_format($maxDistSq, 12, '.', '')]);
            }
        }

        match ($f['sort'] ?? 'newest') {
            'price_asc' => $usd ? $query->orderByRaw("{$usd} asc", $usdBindings) : $query->orderBy('products.currency')->orderBy('products.price'),
            'price_desc' => $usd ? $query->orderByRaw("{$usd} desc", $usdBindings) : $query->orderBy('products.currency')->orderByDesc('products.price'),
            'rating' => $query->orderByRaw('products.rating_average IS NULL')
                ->orderByDesc('products.rating_average')
                ->orderByDesc('products.reviews_count'),
            'popular' => $query->withSum(['orderItems as sold' => fn ($q) => $q->whereHas(
                'order', fn ($o) => $o->where('status', OrderStatus::Livree->value)
            )], 'quantity')
                ->orderByDesc('sold'),
            'nearest' => $query->orderBy('distance_sq'),
            default => $query->orderByDesc('products.created_at')->orderByDesc('products.id'),
        };

        if (! empty($f['search']) && ($user = auth('sanctum')->user())) {
            app(EventRecorder::class)->record($user, 'search', null, $f['search']);
        }

        if (empty($f['search'])) {
            return ProductResource::collection($query->paginate(12)->withQueryString());
        }

        // Recherche : chaque mot doit apparaître (nom, description, mots-clés ou catégorie)
        $base = clone $query;
        $page = $this->applySearch($query, preg_split('/\s+/', trim($f['search'])), false)->paginate(12)->withQueryString();

        // Aucun résultat : on corrige l'orthographe, puis (si activée) on demande à l'IA ce que la personne cherche
        $correction = null;
        if ($page->total() === 0 && (int) $request->query('page', 1) <= 1) {
            foreach (app(SearchCorrector::class)->alternatives($f['search']) as [$words, $any, $source, $label]) {
                $retry = $this->applySearch(clone $base, $words, $any)->paginate(12)->withQueryString();
                if ($retry->total() > 0) {
                    $page = $retry;
                    $correction = ['original' => $f['search'], 'used' => $label, 'source' => $source];
                    break;
                }
            }
        }

        return ProductResource::collection($page)->additional(['searchCorrection' => $correction]);
    }

    /** $any = vrai : un seul des mots suffit (synonymes proposés par l'IA) ; faux : tous les mots. */
    private function applySearch($query, array $words, bool $any)
    {
        $words = array_slice(array_filter(array_map('trim', $words)), 0, $any ? 8 : 5);

        $match = function ($q, string $word) {
            $like = '%'.addcslashes($word, '%_\\').'%';
            $q->where(fn ($w) => $w
                ->where('products.name', 'like', $like)
                ->orWhere('products.description', 'like', $like)
                ->orWhere('products.search_keywords', 'like', $like)
                ->orWhereHas('category', fn ($c) => $c->where('name', 'like', $like)));
        };

        if ($any) {
            return $query->where(function ($q) use ($words, $match) {
                foreach ($words as $word) {
                    $q->orWhere(fn ($w) => $match($w, $word));
                }
            });
        }

        foreach ($words as $word) {
            $match($query, $word);
        }

        return $query;
    }

    public function show(Product $product)
    {
        abort_unless(Product::purchasable()->whereKey($product->id)->exists(), 404);

        $user = auth('sanctum')->user();
        if ($user) {
            app(EventRecorder::class)->record($user, 'view', $product);
        }

        // Vues : une par personne (compte ou adresse IP) toutes les 6 h ; le vendeur et l'équipe ne comptent pas
        if (! $user || ((int) $user->id !== (int) $product->vendor_id && ! $user->isAdmin())) {
            $viewer = $user ? "u{$user->id}" : 'ip'.md5((string) request()->ip().'|'.substr((string) request()->userAgent(), 0, 60));
            if (Cache::add("pv:{$product->id}:{$viewer}", 1, now()->addHours(6))) {
                Product::whereKey($product->id)->increment('views_count');
                $product->views_count = (int) $product->views_count + 1;
            }
        }

        $product->load(['category.attributeDefinitions', 'variants', 'vendor:id,name,rating_average,rating_count', 'vendor.vendorProfile:id,user_id,business_name,street,district,city,is_producer,production_place,verification_tier', 'images']);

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

        $disk = Storage::disk('public');
        $path = "share/products/{$product->id}-{$image->id}.jpg";

        if (! $disk->exists($path)) {
            $source = (new ImageManager(new Driver))
                ->read($disk->path($image->path))
                ->cover(800, 800);
            $disk->put($path, (string) $source->toJpeg(82));
        }

        return response()->file($disk->path($path), [
            'Content-Type' => 'image/jpeg',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
