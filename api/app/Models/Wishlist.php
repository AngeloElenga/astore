<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Liste d'envies à partager (mariage, anniversaire, naissance…). */
class Wishlist extends Model
{
    public const OCCASIONS = ['wedding' => 'Mariage', 'birthday' => 'Anniversaire', 'birth' => 'Naissance', 'other' => 'Autre occasion'];

    protected $guarded = [];

    protected function casts(): array
    {
        return ['event_date' => 'date', 'is_open' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(WishlistItem::class)->orderBy('position')->orderBy('id');
    }
}
