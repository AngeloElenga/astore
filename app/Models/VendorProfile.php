<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VendorProfile extends Model
{
    protected $fillable = [
        'business_name', 'business_description',
        'street', 'district', 'city', 'latitude', 'longitude',
    ];

    protected function casts(): array
    {
        return [
            'latitude'  => 'float',
            'longitude' => 'float',
            ''
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}