<?php

namespace App\Models;

use App\Support\Cities;
use App\Support\Communes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Address extends Model
{
    /** 'user_id' absent : il vient toujours de l'utilisateur connecté. */
    protected $fillable = [
        'label', 'street', 'district', 'city', 'postal_code',
        'country', 'latitude', 'longitude', 'is_default', 'commune',
    ];

    /** La commune est choisie, ou devinée dans le quartier et la rue. */
    protected static function booted(): void
    {
        static::saving(function (self $a) {
            // Nom de ville harmonisé (« lubumbashi » → « Lubumbashi ») ; la commune est cherchée dans cette ville
            $a->city = Cities::normalize($a->city) ?? $a->city;
            $a->commune = Communes::normalize($a->commune, $a->city) ?? Communes::guessIn($a->city, $a->district, $a->street);
        });
    }

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'is_default' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
