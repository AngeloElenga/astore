<?php

namespace App\Models;

use App\Enums\VehicleType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverProfile extends Model
{
    /** 'is_validated' absent : seul l'admin peut valider. */
    protected $fillable = ['vehicle_type', 'license_plate'];

    protected function casts(): array
    {
        return [
            'vehicle_type'        => VehicleType::class,
            'is_validated'        => 'boolean',
            'is_available'        => 'boolean',
            'current_latitude'    => 'float',
            'current_longitude'   => 'float',
            'location_updated_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}