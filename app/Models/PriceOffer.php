<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PriceOffer extends Model
{
    public const OPEN = ['pending', 'countered'];

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'currency'     => Currency::class,
            'list_price'   => 'decimal:2',
            'client_price' => 'decimal:2',
            'vendor_price' => 'decimal:2',
            'agreed_price' => 'decimal:2',
            'respond_by'   => 'datetime',
            'valid_until'  => 'datetime',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    /** Déjà utilisée dans une commande qui n'est pas annulée ? */
    public function isUsed(): bool
    {
        return OrderItem::where('price_offer_id', $this->id)
            ->whereHas('order', fn ($q) => $q->where('status', '!=', OrderStatus::Annulee->value))
            ->exists();
    }

    /** Prix accepté, encore valable et pas encore commandé. */
    public function usable(): bool
    {
        return $this->status === 'accepted' && $this->valid_until?->isFuture() && ! $this->isUsed();
    }
}
