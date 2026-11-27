<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\Rating;
use App\Models\User;
use App\Models\VendorProfile;
use App\Models\VendorSubscription;
use App\Services\DistanceCalculator;
use App\Services\StockAlertService;
use App\Services\SubscriptionService;
use App\Support\Cities;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class VendorPublicController extends Controller
{
    /** Toutes les boutiques validées : recherche, quartier, catégorie, tri (« près de moi » avec la position). */
    public function index(Request $request)
    {
        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'category' => ['nullable', 'integer'],
            'sort' => ['nullable', 'in:popular,rating,newest,name,nearest'],
            'lat' => ['nullable', 'required_if:sort,nearest', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'required_with:lat', 'numeric', 'between:-180,180'],
        ]);

        $query = User::query()
            ->where('role', UserRole::Vendeur->value)
            ->where('is_active', true)
            ->whereHas('vendorProfile', fn ($q) => $q->where('is_validated', true))
            // Plusieurs villes ouvertes : les boutiques de la ville choisie
            ->when(Cities::requested($request), fn ($q, $city) => $q->whereHas('vendorProfile', fn ($p) => Cities::whereCity($p, $city)))
            ->whereHas('products', fn ($q) => $q->purchasable())   // seulement les boutiques qui ont quelque chose à vendre
            ->with('vendorProfile')
            ->withCount(['products as products_count' => fn ($q) => $q->purchasable()])
            ->when($f['search'] ?? null, fn ($q, $s) => $q->whereHas('vendorProfile', fn ($p) => $p
                ->where('business_name', 'like', '%'.addcslashes($s, '%_\\').'%')
                ->orWhere('slogan', 'like', '%'.addcslashes($s, '%_\\').'%')))
            ->when($f['district'] ?? null, fn ($q, $d) => $q->whereHas('vendorProfile', fn ($p) => $p->where('district', $d)))
            ->when($f['category'] ?? null, fn ($q, $c) => $q->whereHas('products', fn ($p) => $p->purchasable()->where('products.category_id', $c)));

        // Formules « mise en avant » : ces boutiques passent en tête du classement par défaut
        $subs = app(SubscriptionService::class);
        $featuredIds = $subs->enabled() ? $subs->plans()->filter->allows('featured')->pluck('id')->all() : [];
        if ($featuredIds && ($f['sort'] ?? 'popular') === 'popular') {
            $query->orderByRaw('(select count(*) from vendor_subscriptions vs where vs.vendor_id = users.id and vs.plan_id in ('
                .implode(',', array_map('intval', $featuredIds)).") and vs.status in ('trial', 'active') and vs.starts_at <= ? and vs.ends_at > ?) desc", [now(), now()]);
        }

        match ($f['sort'] ?? 'popular') {
            'rating' => $query->orderByRaw('rating_average IS NULL')->orderByDesc('rating_average')->orderByDesc('rating_count'),
            'newest' => $query->latest('users.id'),
            'name' => $query->orderBy(VendorProfile::select('business_name')->whereColumn('vendor_profiles.user_id', 'users.id')->limit(1)),
            'nearest' => $query->join('vendor_profiles as vp', 'vp.user_id', '=', 'users.id')
                ->orderByRaw('vp.latitude IS NULL')
                ->orderByRaw('((vp.latitude - ?) * (vp.latitude - ?) + (vp.longitude - ?) * (vp.longitude - ?) * ?)', [
                    (float) $f['lat'], (float) $f['lat'], (float) $f['lng'], (float) $f['lng'], cos(deg2rad((float) $f['lat'])) ** 2,
                ]),
            default => $query->withCount(['vendorOrders as delivered_count' => fn ($o) => $o->where('status', OrderStatus::Livree->value)])
                ->orderByDesc('delivered_count')->orderByDesc('products_count'),
        };

        $page = $query->paginate(24)->withQueryString();

        // Distance (à vol d'oiseau), calculée ici : le tri « près de moi » se fait sur la page
        $distance = app(DistanceCalculator::class);
        $featured = $featuredIds ? VendorSubscription::whereIn('vendor_id', $page->getCollection()->pluck('id'))
            ->whereIn('plan_id', $featuredIds)->whereIn('status', VendorSubscription::CURRENT)
            ->where('starts_at', '<=', now())->where('ends_at', '>', now())->pluck('vendor_id')->flip() : collect();
        $items = $page->getCollection()->map(function (User $u) use ($f, $distance, $featured) {
            $p = $u->vendorProfile;

            return [
                'id' => $u->id,
                'businessName' => $p->business_name,
                'slogan' => $p->slogan,
                'description' => Str::limit((string) $p->business_description, 140),
                'logo' => $p->logoUrl(),
                'banner' => $p->bannerUrls()[0] ?? null,
                'district' => $p->district,
                'city' => $p->city,
                'rating' => ['average' => $u->rating_average !== null ? (float) $u->rating_average : null, 'count' => (int) $u->rating_count],
                'productsCount' => (int) $u->products_count,
                'featured' => $featured->has($u->id),
                'verification' => $p->verification_tier ?? 'unverified',
                'isOpenNow' => $p->isOpenNow(),
                'isTemporarilyClosed' => (bool) $p->is_temporarily_closed,
                'distanceKm' => isset($f['lat']) && $p->latitude !== null
                    ? round($distance->km((float) $f['lat'], (float) $f['lng'], $p->latitude, $p->longitude), 1) : null,
            ];
        });

        return response()->json([
            'data' => $items,
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
            'districts' => VendorProfile::where('is_validated', true)->whereNotNull('district')->distinct()->orderBy('district')->pluck('district'),
        ]);
    }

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
                'score' => $r->score,
                'comment' => $r->comment,
                'author' => Str::before($r->rater->name, ' '),
                'createdAt' => $r->created_at->toIso8601String(),
            ]);

        return response()->json([
            'id' => $user->id,
            'businessName' => $profile->business_name,
            'description' => $profile->business_description,
            'city' => $profile->city,
            'district' => $profile->district,
            'commune' => $profile->commune,
            'deliveryCommunes' => $profile->delivery_communes ?? [],
            'rating' => [
                'average' => $user->rating_average !== null ? (float) $user->rating_average : null,
                'count' => (int) $user->rating_count,
            ],
            'productsCount' => Product::purchasable()->where('vendor_id', $user->id)->count(),
            'featured' => app(SubscriptionService::class)->planFor($user->id)?->allows('featured') ?? false,
            'verification' => $profile->verification_tier ?? 'unverified',
            'reviews' => $reviews,
            // Vitrine
            'slogan' => $profile->slogan,
            'logo' => $profile->logoUrl(),
            'banners' => $profile->bannerUrls(),
            'openingHours' => (object) ($profile->opening_hours ?? []),
            'isOpenNow' => $profile->isOpenNow(),
            'isTemporarilyClosed' => (bool) $profile->is_temporarily_closed,
            'closedMessage' => $profile->closed_message,
            'whatsapp' => $profile->whatsapp,
            'socials' => (object) ($profile->socials ?? []),
            'street' => $profile->street,
            'location' => $profile->latitude !== null ? ['latitude' => $profile->latitude, 'longitude' => $profile->longitude] : null,
            'memberSince' => $user->created_at?->toIso8601String(),
            'deliveredOrders' => Order::where('vendor_id', $user->id)->where('status', OrderStatus::Livree->value)->count(),
            // Rayons de la boutique, pour filtrer ses produits
            'categories' => Category::query()
                ->whereHas('products', fn ($q) => $q->purchasable()->where('vendor_id', $user->id))
                ->withCount(['products as count' => fn ($q) => $q->purchasable()->where('vendor_id', $user->id)])
                ->orderBy('name')->get(['id', 'name', 'slug'])
                ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'count' => (int) $c->count])->values(),
            'onSaleCount' => Product::purchasable()->where('vendor_id', $user->id)
                ->whereNotNull('sale_price')
                ->where(fn ($q) => $q->whereNull('sale_starts_at')->orWhere('sale_starts_at', '<=', now()))
                ->where(fn ($q) => $q->whereNull('sale_ends_at')->orWhere('sale_ends_at', '>', now()))
                ->count(),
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
