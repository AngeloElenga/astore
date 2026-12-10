<?php

namespace App\Models;

use App\Enums\Currency;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class PromoCode extends Model
{
    use SoftDeletes;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'currency' => Currency::class,
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'is_active' => 'boolean',
            'advertised' => 'boolean',
            'first_order_only' => 'boolean',
            'amounts' => 'array',
            'min_amounts' => 'array',
        ];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vendor_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function isPlatform(): bool
    {
        return $this->vendor_id === null;
    }

    /** Bon personnel (parrainage) : utilisable seulement par son titulaire. */
    public function isPersonal(): bool
    {
        return $this->user_id !== null;
    }
}
