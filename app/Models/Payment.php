<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Enums\PaymentStatus;
use App\Enums\MobileOperator;
use App\Enums\Currency;

class Payment extends Model
{
    use HasUuids;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status'           => PaymentStatus::class,
            'operator'         => MobileOperator::class,
            'currency'         => Currency::class,
            'amount'           => 'decimal:2',
            'provider_payload' => 'array',
            'completed_at'     => 'datetime',
        ];
    }

    public function checkout(): BelongsTo
    {
        return $this->belongsTo(Checkout::class);
    }
}
