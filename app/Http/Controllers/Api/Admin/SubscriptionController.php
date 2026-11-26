<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\VendorSubscription;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;

/** Formules d'abonnement (prix, commission, limites) et abonnements des boutiques. */
class SubscriptionController extends Controller
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function plans()
    {
        return response()->json([
            'enabled' => $this->subscriptions->enabled(),
            'features' => SubscriptionPlan::FEATURES,
            'data' => SubscriptionPlan::orderBy('position')->get()->map->toApi()->values(),
        ]);
    }

    public function updatePlan(Request $request, SubscriptionPlan $plan)
    {
        $money = ['nullable', 'numeric', 'min:0', 'max:100000000'];
        $data = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'tagline' => ['nullable', 'string', 'max:160'],
            'is_active' => ['required', 'boolean'],
            'commission_percent' => ['required', 'numeric', 'min:0', 'max:50'],
            'trial_days' => ['required', 'integer', 'min:0', 'max:90'],
            'max_products' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'max_staff' => ['nullable', 'integer', 'min:0', 'max:100'],
            'prices' => ['nullable', 'array'],
            'prices.*' => ['array'],
            'prices.*.USD' => $money,
            'prices.*.CDF' => $money,
            'features' => ['present', 'array'],
            'features.*' => ['boolean'],
        ]);

        abort_if($plan->isFree() && ! $data['is_active'], 422, 'La formule Gratuit reste toujours disponible : c’est celle des boutiques sans abonnement.');

        $prices = collect($data['prices'] ?? [])->only(array_keys(SubscriptionPlan::PERIODS))
            ->map(fn ($p) => array_filter(['USD' => $p['USD'] ?? null, 'CDF' => $p['CDF'] ?? null], fn ($v) => $v !== null && (float) $v > 0))
            ->filter()->all();

        $features = collect(SubscriptionPlan::FEATURES)->keys()->mapWithKeys(fn ($k) => [$k => (bool) ($data['features'][$k] ?? false)])->all();

        $plan->update([
            'name' => $data['name'],
            'tagline' => $data['tagline'] ?? null,
            'is_active' => $data['is_active'],
            'commission_percent' => $data['commission_percent'],
            'trial_days' => $plan->isFree() ? 0 : $data['trial_days'],
            'prices' => $plan->isFree() ? null : ($prices ?: null),
            'limits' => ['max_products' => $data['max_products'] ?? null, 'max_staff' => $data['max_staff'] ?? null] + $features,
        ]);

        // Limites plus basses : appliquées tout de suite aux boutiques de cette formule
        VendorSubscription::where('plan_id', $plan->id)->whereIn('status', VendorSubscription::CURRENT)->where('ends_at', '>', now())
            ->pluck('vendor_id')->unique()->each(fn ($id) => $this->subscriptions->enforceLimits((int) $id));

        return response()->json($plan->fresh()->toApi());
    }

    public function index(Request $request)
    {
        $subs = VendorSubscription::with(['plan', 'vendor:id,name,phone', 'vendor.vendorProfile:id,user_id,business_name'])
            ->when($request->query('status'), fn ($q, $s) => $s === 'current'
                ? $q->whereIn('status', VendorSubscription::CURRENT)->where('ends_at', '>', now())
                : $q->where('status', $s))
            ->when($request->query('plan'), fn ($q, $p) => $q->whereHas('plan', fn ($w) => $w->where('code', $p)))
            ->when($request->query('search'), fn ($q, $s) => $q->whereHas('vendor', fn ($w) => $w->where('name', 'like', '%'.addcslashes($s, '%_\\').'%')
                ->orWhereHas('vendorProfile', fn ($v) => $v->where('business_name', 'like', '%'.addcslashes($s, '%_\\').'%'))))
            ->latest('id')->paginate(25);

        $current = VendorSubscription::whereIn('status', VendorSubscription::CURRENT)->where('starts_at', '<=', now())->where('ends_at', '>', now());

        return response()->json([
            'data' => $subs->getCollection()->map(fn (VendorSubscription $s) => $s->toApi() + [
                'vendor' => ['id' => $s->vendor_id, 'name' => $s->vendor?->vendorProfile?->business_name ?? $s->vendor?->name, 'phone' => $s->vendor?->phone],
            ])->values(),
            'meta' => ['current_page' => $subs->currentPage(), 'last_page' => $subs->lastPage(), 'total' => $subs->total()],
            'stats' => [
                'byPlan' => (clone $current)->selectRaw('plan_id, count(*) as n')->groupBy('plan_id')->pluck('n', 'plan_id'),
                'trials' => (clone $current)->where('status', VendorSubscription::TRIAL)->count(),
                'revenue' => VendorSubscription::whereIn('method', ['wallet', 'mobile_money'])->whereIn('status', [VendorSubscription::ACTIVE, VendorSubscription::EXPIRED, VendorSubscription::REPLACED])
                    ->where('created_at', '>=', now()->startOfMonth())->selectRaw('currency, sum(amount) as total')->groupBy('currency')->pluck('total', 'currency'),
            ],
        ]);
    }

    /** Offrir ou prolonger une formule à une boutique. */
    public function grant(Request $request)
    {
        $data = $request->validate([
            'vendor_id' => ['required', 'integer', 'exists:users,id'],
            'plan_id' => ['required', 'integer', 'exists:subscription_plans,id'],
            'days' => ['required', 'integer', 'min:1', 'max:730'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);
        $vendor = User::findOrFail($data['vendor_id']);
        abort_unless($vendor->role === UserRole::Vendeur, 422, 'Ce compte n’est pas une boutique.');

        $sub = $this->subscriptions->grant($request->user(), $vendor, SubscriptionPlan::findOrFail($data['plan_id']), (int) $data['days'], $data['note'] ?? null);

        return response()->json($sub->toApi(), 201);
    }
}
