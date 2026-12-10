<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    /**
     * Une commande n'est JAMAIS créée à partir de $request->all().
     * Elle n'est créée que par CheckoutService, avec des valeurs calculées.
     */
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'is_deposit' => 'boolean',
            'balance_due' => 'decimal:2',
            'handed_over_at' => 'datetime',
            'status' => OrderStatus::class,
            'currency' => Currency::class,
            'subtotal' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
            'service_fee' => 'decimal:2',
            'total' => 'decimal:2',
            'delivery_latitude' => 'float',
            'delivery_longitude' => 'float',
            'estimated_delivery_at' => 'datetime',
            'distance_km' => 'float',
            'pickup_latitude' => 'float',
            'pickup_longitude' => 'float',
            'payment_status' => OrderPaymentStatus::class,
            'payment_currency' => Currency::class,
            'fx_rate' => 'decimal:4',
            'charge_amount' => 'decimal:2',
            'commission_amount' => 'decimal:2',
            'settled_at' => 'datetime',
            'cash_remitted_at' => 'datetime',
            'delivery_commission_amount' => 'decimal:2',
            'refunded_amount' => 'decimal:2',
            'traffic_alert_sent_at' => 'datetime',
            'promo_code_id' => 'integer',
            'discount_amount' => 'decimal:2',
            'discount_funded_by' => 'string',
            'group_released_at' => 'datetime',
            'group_hold' => 'boolean',
            'group_buy_id' => 'integer',
            'ready_at' => 'datetime',
            'driver_bonus' => 'decimal:2',
            'pass_discount_amount' => 'decimal:2',
            'gift_for_user_id' => 'integer',
        ];
    }

    public function checkout(): BelongsTo
    {
        return $this->belongsTo(Checkout::class, 'checkout_id');
    }

    /** Le vendeur peut-il traiter cette commande ? (payée, ou à payer en espèces) */
    public function canBeFulfilled(): bool
    {
        return ! $this->group_hold && in_array($this->payment_status, [OrderPaymentStatus::Paid, OrderPaymentStatus::CashDue], true);
    }

    /** Visible du vendeur : payée (ou en espèces) et pas en attente d'un achat groupé. */
    public function visibleToVendor(): bool
    {
        return ! $this->group_hold && $this->payment_status !== OrderPaymentStatus::Unpaid;
    }

    public function groupBuy(): BelongsTo
    {
        return $this->belongsTo(GroupBuy::class);
    }

    /**
     * Ce qu'un livreur peut prendre en une seule course : la commande seule, ou, en livraison groupée, toutes
     * les commandes prêtes du groupe — une fois que plus aucune boutique n'est en train de préparer
     * (ou que l'attente maximale est dépassée). null : rien à proposer pour l'instant.
     */
    public function readyForPickupGroup(): ?Collection
    {
        $isReady = fn (Order $o) => $o->status === OrderStatus::Prete && $o->driver_id === null;

        if (! $this->delivery_group) {
            return $isReady($this) ? new Collection([$this]) : null;
        }

        $siblings = $this->deliverySiblings();
        $ready = $siblings->filter($isReady)->values();
        $waiting = $siblings->filter(fn (Order $o) => $o->driver_id === null && ! $o->group_hold
            && in_array($o->status, [OrderStatus::EnAttente, OrderStatus::Acceptee, OrderStatus::EnPreparation], true));

        if ($ready->isEmpty()) {
            return null;
        }
        if ($waiting->isNotEmpty() && $siblings->every(fn (Order $o) => $o->group_released_at === null)) {
            return null;
        }

        return $ready;
    }

    /** Commandes du même panier livrées ensemble (elle comprise), hors annulées. */
    public function deliverySiblings(): Collection
    {
        if (! $this->delivery_group) {
            return new Collection([$this]);
        }

        return self::where('delivery_group', $this->delivery_group)
            ->where('status', '!=', OrderStatus::Annulee->value)
            ->orderBy('id')->get();
    }

    /** Commandes visibles du vendeur et dans les statistiques : tout sauf « non payée ». */
    public function scopeSettled(Builder $query): Builder
    {
        return $query->where('group_hold', false)->whereIn('payment_status', [
            OrderPaymentStatus::Paid->value,
            OrderPaymentStatus::CashDue->value,
            OrderPaymentStatus::Refunded->value,
        ]);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'driver_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('id');
    }

    public function delivery(): HasOne
    {
        return $this->hasOne(Delivery::class);
    }

    public function claim(): HasOne
    {
        return $this->hasOne(Claim::class);
    }

    public function promoCode(): BelongsTo
    {
        return $this->belongsTo(PromoCode::class)->withTrashed();   // reste lisible même archivé
    }
}
