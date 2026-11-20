<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\PromoCode;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PromoCodeController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $codes = PromoCode::query()
            ->with('vendor.vendorProfile:id,user_id,business_name')
            ->withCount(['orders as uses_count' => fn ($q) => $q->where('status', '!=', OrderStatus::Annulee->value)
                ->select(DB::raw('count(distinct checkout_id)'))])
            ->when(! $user->isAdmin(), fn ($q) => $q->where('vendor_id', $user->id))
            ->latest()
            ->paginate(30);

        return response()->json($codes->through(fn (PromoCode $p) => $this->format($p)));
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $request->merge(['code' => Str::upper(trim((string) $request->input('code')))]);

        $data = $request->validate([
            'code'                => ['required', 'regex:/^[A-Z0-9-]{4,20}$/', 'unique:promo_codes,code'],
            'type'                => ['required', Rule::in(['percent', 'fixed'])],
            'value'               => ['required', 'numeric', 'min:0.01', $request->input('type') === 'percent' ? 'max:90' : 'max:100000000'],
            'currency'            => ['required', Rule::enum(Currency::class)],
            'min_subtotal'        => ['nullable', 'numeric', 'min:0'],
            'max_discount'        => ['nullable', 'numeric', 'min:0.01'],
            'starts_at'           => ['nullable', 'date'],
            'ends_at'             => ['nullable', 'date', 'after:now', 'after_or_equal:starts_at'],
            'max_uses'            => ['nullable', 'integer', 'min:1'],
            'max_uses_per_client' => ['nullable', 'integer', 'min:1', 'max:100'],
            'first_order_only'    => ['boolean'],
        ], ['code.regex' => 'Le code doit faire de 4 à 20 caractères : lettres, chiffres ou tirets.']);

        $promo = PromoCode::create($data + [
            'vendor_id'           => $user->isAdmin() ? null : $user->id,
            'created_by'          => $user->id,
            'max_uses_per_client' => $data['max_uses_per_client'] ?? 1,
        ]);

        return response()->json($this->format($promo->loadCount('orders as uses_count')), 201);
    }

    /** Seuls l'activation, la date de fin et le nombre maximum se modifient : la remise elle-même est figée. */
    public function update(Request $request, PromoCode $promoCode)
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || (int) $promoCode->vendor_id === (int) $user->id, 404);

        $data = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'ends_at'   => ['sometimes', 'nullable', 'date'],
            'max_uses'  => ['sometimes', 'nullable', 'integer', 'min:1'],
        ]);

        $promoCode->update($data);

        return response()->json($this->format($promoCode->loadCount('orders as uses_count')));
    }

    /** Supprime un code : définitivement s'il n'a jamais servi, sinon il est archivé (l'historique des commandes le garde). */
    public function destroy(Request $request, PromoCode $promoCode)
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || (int) $promoCode->vendor_id === (int) $user->id, 404);

        $used = $promoCode->orders()->exists() || \App\Models\Checkout::where('promo_code_id', $promoCode->id)->exists();

        $used ? $promoCode->delete() : $promoCode->forceDelete();

        return response()->json(['deleted' => true, 'archived' => $used]);
    }

    private function format(PromoCode $p): array
    {
        return [
            'id'               => $p->id,
            'code'             => $p->code,
            'type'             => $p->type,
            'value'            => (float) $p->value,
            'currency'         => $p->currency->value,
            'minSubtotal'      => $p->min_subtotal !== null ? (float) $p->min_subtotal : null,
            'maxDiscount'      => $p->max_discount !== null ? (float) $p->max_discount : null,
            'startsAt'         => $p->starts_at?->toIso8601String(),
            'endsAt'           => $p->ends_at?->toIso8601String(),
            'maxUses'          => $p->max_uses,
            'maxUsesPerClient' => $p->max_uses_per_client,
            'firstOrderOnly'   => $p->first_order_only,
            'isActive'         => $p->is_active,
            'uses'             => (int) ($p->uses_count ?? 0),
            'vendor'           => $p->vendor ? ['id' => $p->vendor->id, 'name' => $p->vendor->vendorProfile?->business_name ?? $p->vendor->name] : null,
            'createdAt'        => $p->created_at->toIso8601String(),
        ];
    }
}