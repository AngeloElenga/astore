<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Address extends Model
{
    /** 'user_id' absent : il vient toujours de l'utilisateur connecté. */
    protected $fillable = [
        'label', 'street', 'district', 'city', 'postal_code',
        'country', 'latitude', 'longitude', 'is_default',
    ];

    protected function casts(): array
    {
        return [
            'latitude'   => 'float',
            'longitude'  => 'float',
            'is_default' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}