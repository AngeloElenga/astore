<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TeamAlert extends Model
{
    public const KINDS = [
        'sos' => 'SOS : je suis en danger',
        'accident' => 'Accident',
        'theft' => 'Vol ou agression',
        'threat' => 'Menace ou comportement violent',
        'dispute' => 'Litige grave sur une commande',
        'other' => 'Autre urgence',
    ];

    protected $guarded = [];

    protected function casts(): array
    {
        return ['position_at' => 'datetime', 'acknowledged_at' => 'datetime', 'resolved_at' => 'datetime', 'latitude' => 'float', 'longitude' => 'float'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    public function isSerious(): bool
    {
        return in_array($this->kind, ['sos', 'accident', 'theft', 'threat'], true);
    }
}
