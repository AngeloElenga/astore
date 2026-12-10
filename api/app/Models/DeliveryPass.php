<?php

namespace App\Models;

use App\Enums\Currency;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Abonnement livraison d'un client : remise sur les frais de livraison pendant une période. */
class DeliveryPass extends Model
{
    public const PENDING = 'pending';

    public const ACTIVE = 'active';

    public const EXPIRED = 'expired';

    public const FAILED = 'failed';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'currency' => Currency::class, 'amount' => 'decimal:2', 'max_discount' => 'array',
            'discount_percent' => 'integer', 'max_deliveries' => 'integer', 'deliveries_used' => 'integer',
            'starts_at' => 'datetime', 'ends_at' => 'datetime', 'reminded_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'delivery_pass_id');
    }

    public function remaining(): int
    {
        return max(0, $this->max_deliveries - $this->deliveries_used);
    }

    public function toApi(): array
    {
        $payment = $this->relationLoaded('payments') ? $this->payments->sortByDesc('created_at')->first() : null;

        return [
            'id' => $this->id, 'period' => $this->period, 'status' => $this->status,
            'currency' => $this->currency->value, 'amount' => (float) $this->amount,
            'discountPercent' => $this->discount_percent, 'maxDiscount' => $this->max_discount,
            'maxDeliveries' => $this->max_deliveries, 'deliveriesUsed' => $this->deliveries_used, 'remaining' => $this->remaining(),
            'startsAt' => $this->starts_at?->toIso8601String(), 'endsAt' => $this->ends_at?->toIso8601String(),
            'payment' => $payment ? ['id' => $payment->id, 'status' => $payment->status->value] : null,
        ];
    }
}
