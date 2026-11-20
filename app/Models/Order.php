<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\OrderStatus;
use App\Enums\OrderPaymentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Builder;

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
            'status'                => OrderStatus::class,
            'currency'              => Currency::class,
            'subtotal'              => 'decimal:2',
            'delivery_fee'          => 'decimal:2',
            'service_fee'           => 'decimal:2',
            'total'                 => 'decimal:2',
            'delivery_latitude'     => 'float',
            'delivery_longitude'    => 'float',
            'estimated_delivery_at' => 'datetime',
            'distance_km'      => 'float',
            'pickup_latitude'  => 'float',
            'pickup_longitude' => 'float',
            'payment_status'    => OrderPaymentStatus::class,
            'payment_currency'  => Currency::class,
            'fx_rate'           => 'decimal:4',
            'charge_amount'     => 'decimal:2',
            'commission_amount' => 'decimal:2',
            'settled_at' => 'datetime',
            'cash_remitted_at' => 'datetime',
            'delivery_commission_amount' => 'decimal:2', 
            'refunded_amount' => 'decimal:2',
            'traffic_alert_sent_at' => 'datetime',
            'promo_code_id' => 'integer',
            'discount_amount' => 'decimal:2',
            'discount_funded_by' => 'string',
        ];
    }

    public function checkout(): BelongsTo
    {
        return $this->belongsTo(Checkout::class, 'checkout_id');
    }

    /** Le vendeur peut-il traiter cette commande ? (payée, ou à payer en espèces) */
    public function canBeFulfilled(): bool
    {
        return in_array($this->payment_status, [OrderPaymentStatus::Paid, OrderPaymentStatus::CashDue], true);
    }

    /** Commandes visibles du vendeur et dans les statistiques : tout sauf « non payée ». */
    public function scopeSettled(Builder $query): Builder
    {
        return $query->whereIn('payment_status', [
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

