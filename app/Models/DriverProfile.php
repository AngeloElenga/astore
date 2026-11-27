<?php

namespace App\Models;

use App\Enums\VehicleType;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverProfile extends Model
{
    /** 'is_validated' absent : seul l'admin peut valider. */
    protected $fillable = [
        'vehicle_type',
        'license_plate',
        'id_document_type',
        'id_document_number',
        'id_document_photo',
        'guarantor_name',
        'guarantor_phone',
        'mobile_money_provider',
        'mobile_money_number',
        'zones',
        'schedule',
        'city',
    ];

    /** Ville où le livreur travaille (Kinshasa tant qu'il n'en a pas choisi d'autre). */
    public function workCity(): string
    {
        return \App\Support\Cities::of($this->city);
    }

    /** Course dans ses zones ? (départ OU arrivée dans une de ses communes ; aucune zone = partout) */
    public function worksFor(?string $pickupCommune, ?string $deliveryCommune): bool
    {
        $zones = $this->zones ?? [];

        return $zones === [] || in_array($pickupCommune, $zones, true) || in_array($deliveryCommune, $zones, true)
            || ($pickupCommune === null && $deliveryCommune === null);   // commune inconnue : on ne prive personne de la course
    }

    /** Dans ses horaires en ce moment ? (aucun horaire = toujours) — heure de Kinshasa */
    public function onShift(?CarbonInterface $at = null): bool
    {
        $schedule = $this->schedule ?? [];
        if ($schedule === []) {
            return true;
        }
        $now = ($at ?? now())->copy()->timezone('Africa/Kinshasa');
        $slots = $schedule[(string) $now->dayOfWeekIso] ?? [];
        $time = $now->format('H:i');

        foreach ($slots as [$from, $to]) {
            if ($time >= $from && $time < $to) {
                return true;
            }
        }

        return false;
    }

    protected function casts(): array
    {
        return [
            'vehicle_type' => VehicleType::class,
            'is_validated' => 'boolean',
            'is_available' => 'boolean',
            'current_latitude' => 'float',
            'current_longitude' => 'float',
            'location_updated_at' => 'datetime',
            'cash_warning_sent_at' => 'datetime',
            'zones' => 'array',
            'schedule' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
