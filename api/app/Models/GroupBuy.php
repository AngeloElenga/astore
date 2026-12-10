<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Achat groupé : un client ouvre un groupe sur un produit, partage le lien, et chacun paie d'avance au prix de
 * groupe. Quand assez de participants ont payé, toutes les commandes partent chez le vendeur ; sinon, à la fin
 * du délai, elles sont annulées et remboursées.
 */
class GroupBuy extends Model
{
    public const OPEN = 'open';

    public const COMPLETED = 'completed';

    public const EXPIRED = 'expired';

    public const CANCELLED = 'cancelled';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'currency' => Currency::class,
            'target' => 'integer',
            'expires_at' => 'datetime',
            'completed_at' => 'datetime',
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

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function leader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'leader_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /** Participants qui ont payé (et ne sont pas partis). */
    public function paidOrders(): HasMany
    {
        return $this->orders()
            ->where('status', '!=', OrderStatus::Annulee->value)
            ->whereIn('payment_status', [OrderPaymentStatus::Paid->value, OrderPaymentStatus::CashDue->value]);
    }

    public function isOpen(): bool
    {
        return $this->status === self::OPEN && $this->expires_at->isFuture();
    }

    public function toApi(?User $viewer = null): array
    {
        $paid = $this->relationLoaded('paidOrders') ? $this->paidOrders : $this->paidOrders()->get(['id', 'client_id']);
        $product = $this->product;

        return [
            'code' => $this->code,
            'status' => $this->status === self::OPEN && $this->expires_at->isPast() ? self::EXPIRED : $this->status,
            'unitPrice' => (float) $this->unit_price,
            'normalPrice' => $product ? (float) $product->price : null,
            'currency' => $this->currency->value,
            'target' => $this->target,
            'joined' => $paid->count(),
            'expiresAt' => $this->expires_at->toIso8601String(),
            'completedAt' => $this->completed_at?->toIso8601String(),
            'leaderName' => Str::before((string) $this->leader?->name, ' '),
            'isMember' => $viewer ? $paid->contains('client_id', $viewer->id) : false,
            'variant' => $this->variant ? ['id' => $this->variant->id, 'label' => $this->variant->label()] : null,
            'product' => $product ? [
                'id' => $product->id,
                'name' => $product->name,
                'image' => $product->images()->orderBy('position')->first()?->thumb_url,
                'shop' => $product->vendor?->vendorProfile?->business_name ?? $product->vendor?->name,
                'stock' => $this->variant ? (int) $this->variant->stock : (int) $product->stock,
            ] : null,
        ];
    }
}
