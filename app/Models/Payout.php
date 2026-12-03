<?php

namespace App\Models;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payout extends Model
{
    use HasUuids;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'type' => PayoutType::class,
            'status' => PayoutStatus::class,
            'operator' => MobileOperator::class,
            'currency' => Currency::class,
            'amount' => 'decimal:2',
            'fee_amount' => 'decimal:2',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
