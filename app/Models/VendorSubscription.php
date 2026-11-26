<?php

namespace App\Models;

use App\Enums\Currency;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Une période d'abonnement d'une boutique (essai gratuit, payée, ou en attente de paiement). */
class VendorSubscription extends Model
{
    public const PENDING = 'pending';    // paiement mobile money en cours

    public const TRIAL = 'trial';

    public const ACTIVE = 'active';

    public const EXPIRED = 'expired';

    public const REPLACED = 'replaced';   // remplacée par une autre formule en cours de période

    public const FAILED = 'failed';

    public const CURRENT = [self::TRIAL, self::ACTIVE];

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'currency' => Currency::class,
            'amount' => 'decimal:2',
            'credit' => 'decimal:2',
            'auto_renew' => 'boolean',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'reminded_at' => 'datetime',
        ];
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'vendor_subscription_id');
    }

    public function isCurrent(): bool
    {
        return in_array($this->status, self::CURRENT, true) && $this->ends_at?->isFuture();
    }

    public function toApi(): array
    {
        $payment = $this->relationLoaded('payments') ? $this->payments->sortByDesc('created_at')->first() : null;

        return [
            'id' => $this->id,
            'plan' => $this->plan ? ['code' => $this->plan->code, 'name' => $this->plan->name] : null,
            'period' => $this->period,
            'status' => $this->status,
            'currency' => $this->currency?->value,
            'amount' => (float) $this->amount,
            'credit' => (float) $this->credit,
            'method' => $this->method,
            'autoRenew' => $this->auto_renew,
            'startsAt' => $this->starts_at?->toIso8601String(),
            'endsAt' => $this->ends_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
            'payment' => $payment ? ['id' => $payment->id, 'status' => $payment->status->value, 'failureReason' => $payment->failure_reason] : null,
            'note' => $this->note,
        ];
    }
}
