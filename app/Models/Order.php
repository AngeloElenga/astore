<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\OrderStatus;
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
        ];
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
}