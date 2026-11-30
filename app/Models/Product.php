<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\ProductUnit;
use App\Support\Cities;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    /** 'vendor_id' absent : il vient toujours de l'utilisateur connecté, jamais de la requête. */
    protected $fillable = [
        'category_id', 'name', 'description',
        'price', 'currency', 'stock', 'unit', 'is_active',
        'sale_price', 'sale_starts_at', 'sale_ends_at', 'specs', 'search_keywords',
        'negotiable', 'auto_accept_price', 'low_stock_alert',
        'group_price', 'group_size', 'group_hours',
        'size_class', 'deposit_percent',
        'harvested_at', 'season_months', 'min_order_qty', 'bulk_price', 'bulk_min_qty',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'currency' => Currency::class,
            'stock' => 'integer',
            'unit' => ProductUnit::class,
            'harvested_at' => 'date',
            'min_order_qty' => 'integer',
            'bulk_price' => 'decimal:2',
            'bulk_min_qty' => 'integer',
            'is_active' => 'boolean',
            'negotiable' => 'boolean',
            'auto_accept_price' => 'decimal:2',
            'group_price' => 'decimal:2',
            'group_size' => 'integer',
            'group_hours' => 'integer',
            'blocked_at' => 'datetime',
            'specs' => 'array',
            'sale_price' => 'decimal:2',
            'sale_starts_at' => 'datetime',
            'sale_ends_at' => 'datetime',
        ];
    }

    public const DEFAULT_LOW_STOCK = 5;

    /** Achat groupé proposé : un prix de groupe plus bas que le prix normal et une taille de groupe. */
    public function offersGroupBuy(): bool
    {
        return $this->group_price !== null && (int) $this->group_size >= 2
            && (float) $this->group_price > 0 && (float) $this->group_price < (float) $this->price;
    }

    /** Seuil d'alerte de stock bas choisi par la boutique (0 = pas d'alerte). */
    public function lowStockThreshold(): int
    {
        return $this->low_stock_alert ?? self::DEFAULT_LOW_STOCK;
    }

    /** La promotion est-elle en cours en ce moment ? */
    public function isOnSale(): bool
    {
        return $this->sale_price !== null
            && (float) $this->sale_price > 0
            && (float) $this->sale_price < (float) $this->price
            && ($this->sale_starts_at === null || $this->sale_starts_at->lte(now()))
            && ($this->sale_ends_at === null || $this->sale_ends_at->gt(now()));
    }

    /** Le prix que paie réellement le client aujourd'hui. */
    public function currentPrice(): string
    {
        return $this->isOnSale() ? (string) $this->sale_price : (string) $this->price;
    }

    /** Prix unitaire pour une quantité : le prix de gros à partir du seuil, s'il est plus bas. */
    public function priceFor(int $quantity): string
    {
        $price = $this->currentPrice();
        if ($this->bulk_price !== null && $this->bulk_min_qty && $quantity >= $this->bulk_min_qty) {
            return (string) min((float) $price, (float) $this->bulk_price);
        }

        return $price;
    }

    /**
     * Mois de saison (1 à 12) ; liste vide = toute l'année.
     * Gardés sous la forme « ,3,4,5, » pour rester lisibles et filtrables en SQL simple.
     */
    public function seasonMonths(): array
    {
        return array_values(array_map('intval', array_filter(explode(',', (string) $this->season_months))));
    }

    public function setSeasonMonthsAttribute($value): void
    {
        $months = collect((array) $value)->map(fn ($m) => (int) $m)->filter(fn ($m) => $m >= 1 && $m <= 12)->unique()->sort()->values();
        $this->attributes['season_months'] = $months->isEmpty() ? null : ','.$months->implode(',').',';
    }

    /** Le produit est-il de saison ce mois-ci ? */
    public function inSeason(?int $month = null): bool
    {
        $months = $this->seasonMonths();

        return $months === [] || in_array($month ?? (int) now()->month, $months, true);
    }

    /** Récolté aujourd'hui ou hier : « frais du jour ». */
    public function isFreshToday(): bool
    {
        return $this->harvested_at !== null && $this->harvested_at->gte(now()->subDay()->startOfDay());
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('id');
    }

    /** Recalcule le stock total à partir des variantes actives. */
    public function syncStockFromVariants(): void
    {
        if ($this->variants()->exists()) {
            $this->forceFill(['stock' => (int) $this->variants()->where('is_active', true)->sum('stock')])->save();
        }
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** Visible et commandable : actif, non bloqué, catégorie active, vendeur actif et validé. */
    /** Produits des boutiques d'une ville (aucun filtre si la ville est null : une seule ville ouverte). */
    public function scopeInCity(Builder $query, ?string $city): Builder
    {
        return $city === null ? $query : $query->whereHas('vendor.vendorProfile', fn ($p) => Cities::whereCity($p, $city));
    }

    public function scopePurchasable(Builder $query): Builder
    {
        $model = $query->getModel();

        return $query->where($model->qualifyColumn('is_active'), true)
            ->whereNull($model->qualifyColumn('blocked_at'))
            ->whereHas('category', fn ($c) => $c->where('is_active', true))
            ->whereHas('vendor', fn ($v) => $v
                ->where('is_active', true)
                ->whereHas('vendorProfile', fn ($p) => $p->where('is_validated', true)));
    }
}
