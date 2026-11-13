<?php

namespace App\Models;

use App\Enums\Currency;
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
        'price', 'currency', 'stock', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'price'     => 'decimal:2',
            'currency'  => Currency::class,
            'stock'     => 'integer',
            'is_active' => 'boolean',
            'blocked_at' => 'datetime',
        ];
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