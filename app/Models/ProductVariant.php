<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductVariant extends Model
{
    protected $fillable = ['options', 'sku', 'price', 'stock', 'is_active'];

    protected function casts(): array
    {
        return [
            'options'   => 'array',
            'price'     => 'decimal:2',
            'stock'     => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    /** « M · Rouge » */
    public function label(): string
    {
        return collect($this->options ?? [])->filter(fn ($v) => $v !== null && $v !== '')->implode(' · ');
    }

    /** Prix payé pour cette variante : son prix propre, sinon celui du produit (promotion comprise). */
    public function currentPrice(): string
    {
        return $this->price !== null ? (string) $this->price : $this->product->currentPrice();
    }

    public function toApi(): array
    {
        return [
            'id'        => $this->id,
            'options'   => (object) ($this->options ?? []),
            'label'     => $this->label(),
            'sku'       => $this->sku,
            'price'     => $this->price !== null ? (float) $this->price : null,
            'finalPrice'=> (float) $this->currentPrice(),
            'stock'     => $this->stock,
            'isActive'  => $this->is_active,
        ];
    }
}
