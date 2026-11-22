<?php

namespace App\Models;

use App\Enums\DeliveryStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Delivery extends Model
{
    /** Créée uniquement par DeliveryService, jamais depuis une requête. */
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status'       => DeliveryStatus::class,
            'accepted_at'  => 'datetime',
            'started_at'   => 'datetime',
            'arrived_at'   => 'datetime',
            'completed_at' => 'datetime',
            'failed_at'    => 'datetime',
            'returned_at'  => 'datetime',
            'handover_flagged' => 'boolean',
            'eta_updated_at' => 'datetime', 
            'last_eta_latitude' => 'float', 
            'last_eta_longitude' => 'float'
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'driver_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereIn('status', array_map(fn ($s) => $s->value, DeliveryStatus::active()));
    }
}