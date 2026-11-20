<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Enums\CheckoutStatus;
use App\Enums\PaymentMethod;
use App\Enums\Currency;

class Checkout extends Model
{
    use HasUuids;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status'            => CheckoutStatus::class,
            'payment_method'    => PaymentMethod::class,
            'payment_currency'  => Currency::class,
            'exchange_rate'     => 'decimal:4',
            'fx_margin_percent' => 'decimal:2',
            'subtotal'          => 'decimal:2',
            'delivery_fee'      => 'decimal:2',
            'client_fee'        => 'decimal:2',
            'total'             => 'decimal:2',
            'expires_at'        => 'datetime',
            'paid_at'           => 'datetime',
            'promo_code_id'     => 'integer',
            'discount_amount'   => 'decimal:2',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'checkout_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function promoCode(): BelongsTo
    {
        return $this->belongsTo(PromoCode::class)->withTrashed();   // reste lisible même archivé
    }
}

