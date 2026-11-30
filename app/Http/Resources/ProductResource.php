<?php

namespace App\Http\Resources;

use App\Services\Ai\ProductModerator;
use App\Services\SubscriptionService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Variantes vendables, avec leur produit déjà en mémoire (pas de requête en plus)
        $sellable = $this->relationLoaded('variants')
            ? $this->variants->where('is_active', true)->each(fn ($v) => $v->setRelation('product', $this->resource))->values()
            : collect();
        $prices = $sellable->map(fn ($v) => (float) $v->currentPrice());
        $inStock = $sellable->filter(fn ($v) => $v->stock > 0)->sortBy(fn ($v) => (float) $v->currentPrice());

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'price' => (float) $this->price,
            'currency' => $this->currency->value,
            // Prix payé aujourd'hui (promotion comprise) et détails de la promotion
            'finalPrice' => (float) $this->resource->currentPrice(),
            'onSale' => $this->resource->isOnSale(),
            'salePercent' => $this->resource->isOnSale()
                ? (int) round((1 - (float) $this->sale_price / (float) $this->price) * 100)
                : null,
            'salePrice' => $this->sale_price !== null ? (float) $this->sale_price : null,
            'saleStartsAt' => $this->sale_starts_at?->toIso8601String(),
            'saleEndsAt' => $this->sale_ends_at?->toIso8601String(),
            'stock' => $this->stock,
            // Unité de vente, ex. « 3 $ / caisse »
            'unit' => $this->unit?->value ?? 'piece',
            'unitLabel' => $this->unit?->label() ?? 'pièce',
            // Produits frais et saison
            'harvestedAt' => $this->harvested_at?->toDateString(),
            'freshToday' => $this->resource->isFreshToday(),
            'seasonMonths' => $this->resource->seasonMonths(),
            'inSeason' => $this->resource->inSeason(),
            // Vente en gros
            'minOrderQty' => $this->min_order_qty,
            'bulk' => $this->bulk_price !== null && $this->bulk_min_qty
                ? ['price' => (float) $this->bulk_price, 'minQty' => (int) $this->bulk_min_qty]
                : null,
            'isLowStock' => $this->resource->lowStockThreshold() > 0 && $this->stock > 0 && $this->stock <= $this->resource->lowStockThreshold(),
            'lowStockAlert' => $this->when((int) $request->user()?->id === (int) $this->vendor_id, fn () => $this->low_stock_alert),
            'isActive' => $this->is_active,
            // Achat groupé proposé par la boutique (prix de groupe débloqué quand le groupe est complet)
            'groupBuy' => $this->offersGroupBuy() && $this->planAllows('group_buy') ? [
                'price' => (float) $this->group_price,
                'size' => (int) $this->group_size,
                'hours' => (int) ($this->group_hours ?: config('astore.group_buy.default_hours', 48)),
            ] : null,
            'groupPrice' => $this->when((int) $request->user()?->id === (int) $this->vendor_id, fn () => $this->group_price !== null ? (float) $this->group_price : null),
            'groupSize' => $this->when((int) $request->user()?->id === (int) $this->vendor_id, fn () => $this->group_size),
            'groupHours' => $this->when((int) $request->user()?->id === (int) $this->vendor_id, fn () => $this->group_hours),
            'negotiable' => (bool) $this->negotiable && $this->planAllows('price_offers'),
            // Objets lourds et réservation avec acompte
            'sizeClass' => $this->size_class ?? 'standard',
            'depositPercent' => $this->deposit_percent !== null ? (int) $this->deposit_percent : null,
            'deposit' => app(\App\Services\FulfillmentService::class)->isDepositProduct($this->resource) ? [
                'percent' => (int) $this->deposit_percent,
                'amount' => app(\App\Services\FulfillmentService::class)->depositCents((int) round((float) $this->currentPrice() * 100), (int) $this->deposit_percent, $this->currency) / 100,
            ] : null,   // l'interrupteur « price_offers » est vérifié par le site et par l'API
            // Prix accepté d'office : seulement pour la boutique elle-même
            'autoAcceptPrice' => $this->when((int) $request->user()?->id === (int) $this->vendor_id, fn () => $this->auto_accept_price !== null ? (float) $this->auto_accept_price : null),
            'images' => $this->whenLoaded('images', fn () => $this->images->map->url->all()),
            'category' => new CategoryResource($this->whenLoaded('category')),
            'vendor' => $this->whenLoaded('vendor', fn () => [
                'id' => $this->vendor->id,
                // Le nom de la boutique, ou celui du compte si le profil boutique n'existe pas encore
                'name' => $this->vendor->vendorProfile?->business_name ?? $this->vendor->name,
                // Badge de confiance : simplified (« Vendeur Approuvé ») ou official (« Vendeur Vérifié »)
                'verification' => $this->vendor->vendorProfile?->verification_tier ?? 'unverified',
                // Producteur (agriculteur, éleveur…) qui vend sa propre production
                'isProducer' => (bool) ($this->vendor->vendorProfile?->is_producer ?? false),
                'productionPlace' => $this->vendor->vendorProfile?->production_place,
                'rating' => [
                    'average' => $this->vendor->rating_average !== null ? (float) $this->vendor->rating_average : null,
                    'count' => (int) $this->vendor->rating_count,
                ],
            ]),
            'createdAt' => $this->created_at?->toIso8601String(),

            'rating' => [
                'average' => $this->rating_average !== null ? (float) $this->rating_average : null,
                'count' => (int) $this->reviews_count,
            ],

            'thumbnails' => $this->whenLoaded('images', fn () => $this->images->map->thumb_url->all()),
            'blocked' => $this->blocked_at !== null,
            'viewsCount' => (int) ($this->views_count ?? 0),
            'blockedReason' => $this->when(
                $request->user() && ($request->user()->isAdmin() || (int) $request->user()->id === (int) $this->vendor_id),
                $this->blocked_reason
            ),
            // Signalement de l'IA : visible de l'équipe seulement
            'aiFlag' => $this->when($request->user()?->isAdmin() === true, fn () => $this->ai_flag ? [
                'category' => $this->ai_flag,
                'label' => ProductModerator::CATEGORIES[$this->ai_flag] ?? $this->ai_flag,
                'reason' => $this->ai_reason,
                'confidence' => $this->ai_confidence !== null ? (float) $this->ai_confidence : null,
            ] : null),
            'searchKeywords' => $this->when($this->isOwnerOrAdmin($request), $this->search_keywords),
            'distanceKm' => $this->when(
                $this->resource->getAttribute('distance_sq') !== null,
                fn () => round(sqrt((float) $this->resource->getAttribute('distance_sq')) * 111.32, 1)
            ),
            // Caractéristiques : valeurs brutes, et liste lisible si les définitions de la catégorie sont chargées
            'specs' => (object) ($this->specs ?? []),
            'specList' => $this->when(
                $this->relationLoaded('category') && $this->category?->relationLoaded('attributeDefinitions'),
                fn () => $this->category->attributeDefinitions
                    ->filter(fn ($a) => ! $a->is_variant && filled(($this->specs ?? [])[$a->key] ?? null))
                    ->map(fn ($a) => ['label' => $a->name, 'value' => (string) $this->specs[$a->key], 'unit' => $a->unit])
                    ->values()->all()
            ),
            // Options de variantes (taille, couleur…) et variantes vendables
            'variantAttributes' => $this->when(
                $this->relationLoaded('category') && $this->category?->relationLoaded('attributeDefinitions'),
                fn () => $this->category->attributeDefinitions->where('is_variant', true)->map->toApi()->values()->all()
            ),
            'variants' => $this->whenLoaded('variants', fn () => $this->variants
                ->when(! $this->isOwnerOrAdmin($request), fn ($c) => $c->where('is_active', true))
                ->map->toApi()->values()->all()),
            'hasVariants' => $this->whenLoaded('variants', fn () => $sellable->isNotEmpty()),
            // Fourchette de prix des variantes : « dès 5 $ » sur le catalogue
            'priceFrom' => $this->when($sellable->isNotEmpty(), fn () => $prices->min()),
            'priceTo' => $this->when($sellable->isNotEmpty(), fn () => $prices->max()),
            // Variante choisie par défaut : la moins chère en stock (son prix est celui affiché)
            'defaultVariantId' => $this->when($sellable->isNotEmpty(), fn () => $inStock->first()?->id ?? $sellable->first()->id),
            // Valeurs proposées par option : {"contenance": ["33 cl", "1 L"]}
            'optionValues' => $this->when($sellable->isNotEmpty(), fn () => (object) $sellable
                ->flatMap(fn ($v) => collect($v->options ?? [])->map(fn ($value, $key) => compact('key', 'value')))
                ->groupBy('key')->map(fn ($g) => $g->pluck('value')->unique()->values())->all()),

            'gallery' => $this->whenLoaded('images', fn () => $this->images
                ->map(fn ($image) => ['id' => $image->id, 'url' => $image->thumb_url])
                ->values()->all()),
        ];
    }

    private function isOwnerOrAdmin(Request $request): bool
    {
        $user = $request->user();

        return $user && ($user->isAdmin() || (int) $user->id === (int) $this->vendor_id);
    }

    /** La formule d'abonnement de la boutique inclut-elle cette fonction ? (toujours oui sans abonnements) */
    private function planAllows(string $feature): bool
    {
        return app(SubscriptionService::class)->allows((int) $this->vendor_id, $feature);
    }
}
