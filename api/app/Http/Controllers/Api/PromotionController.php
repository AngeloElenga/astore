<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\PromoCode;
use App\Support\Cities;
use Illuminate\Support\Facades\Cache;

/**
 * Fenêtre « Bons plans » : les promotions des boutiques mises en avant auprès des visiteurs
 * (produits à prix barré et codes promo que les boutiques ont choisi d'afficher).
 */
class PromotionController extends Controller
{
    public function featured(\App\Services\PlatformSettings $settings)
    {
        $rules = $settings->all()['promo_popup'];

        return response()->json(Cache::remember('promotions.featured', 300, fn () => [
            'products' => $this->products(),
            'codes' => $this->codes(),
        ]) + ['everyHours' => (int) $rules['every_hours'], 'delaySeconds' => (int) $rules['delay_seconds']]);
    }

    private function products(): array
    {
        $now = now();

        return Product::purchasable()->inCity(Cities::requested())
            ->with(['images', 'vendor.vendorProfile:id,user_id,business_name'])
            ->whereNotNull('sale_price')
            ->whereColumn('sale_price', '<', 'price')
            ->where('sale_price', '>', 0)
            ->where(fn ($q) => $q->whereNull('sale_starts_at')->orWhere('sale_starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('sale_ends_at')->orWhere('sale_ends_at', '>', $now))
            ->where('stock', '>', 0)
            // Les plus fortes remises d'abord
            ->orderByRaw('(price - sale_price) / price DESC')
            ->limit(24)
            ->get()
            // Une boutique ne prend pas toute la place : 2 produits au plus par boutique
            ->groupBy('vendor_id')->flatMap(fn ($g) => $g->take(2))
            ->sortByDesc(fn (Product $p) => ((float) $p->price - (float) $p->sale_price) / (float) $p->price)
            ->take(8)
            ->map(fn (Product $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'image' => $p->images->first()?->thumb_url,
                'price' => (float) $p->price,
                'salePrice' => (float) $p->sale_price,
                'currency' => $p->currency->value,
                'percent' => (int) round((1 - (float) $p->sale_price / (float) $p->price) * 100),
                'endsAt' => $p->sale_ends_at?->toIso8601String(),
                'shop' => $p->vendor?->vendorProfile?->business_name,
                'vendorId' => $p->vendor_id,
            ])->values()->all();
    }

    private function codes(): array
    {
        $now = now();

        return PromoCode::with('vendor.vendorProfile:id,user_id,business_name')
            ->where('advertised', true)->where('is_active', true)->whereNull('user_id')
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $now))
            // Boutique encore en ligne (ou code AStore)
            ->where(fn ($q) => $q->whereNull('vendor_id')->orWhereHas('vendor', fn ($v) => $v->where('is_active', true)
                ->whereHas('vendorProfile', fn ($p) => $p->where('is_validated', true))))
            ->latest('id')->limit(6)->get()
            ->filter(fn (PromoCode $c) => $c->max_uses === null || $c->orders()->distinct('checkout_id')->count('checkout_id') < $c->max_uses)
            ->map(fn (PromoCode $c) => [
                'code' => $c->code,
                'type' => $c->type,
                'value' => (float) $c->value,
                'currency' => $c->currency->value,
                'minSubtotal' => $c->min_subtotal !== null ? (float) $c->min_subtotal : null,
                'firstOrderOnly' => $c->first_order_only,
                'endsAt' => $c->ends_at?->toIso8601String(),
                'shop' => $c->vendor?->vendorProfile?->business_name,
                'vendorId' => $c->vendor_id,
            ])->values()->all();
    }
}
