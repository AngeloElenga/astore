<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Mouvement de points de fidélité (+ gagnés à la livraison, − échangés ou repris). */
class LoyaltyEntry extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['points' => 'integer'];
    }
}
