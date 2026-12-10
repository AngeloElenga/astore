<?php

namespace App\Models;

use App\Support\Cities;
use App\Support\Communes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class VendorProfile extends Model
{
    protected $fillable = [
        'business_name', 'business_description',
        'street', 'district', 'city', 'latitude', 'longitude',
        'slogan', 'opening_hours', 'whatsapp', 'socials', 'is_temporarily_closed', 'closed_message',
        'commune', 'delivery_communes',
        'offers_pickup', 'pickup_instructions', 'offers_own_delivery', 'own_delivery_fee',
        'is_producer', 'production_place',
    ];

    protected static function booted(): void
    {
        static::saving(function (self $p) {
            // Nom de ville harmonisé (« lubumbashi » → « Lubumbashi ») ; la commune est cherchée dans cette ville
            $p->city = Cities::normalize($p->city) ?? $p->city;
            $p->commune = Communes::normalize($p->commune, $p->city) ?? Communes::guessIn($p->city, $p->district, $p->street);
        });
    }

    /** La boutique livre-t-elle dans cette commune ? (aucune liste = toute la ville) */
    public function deliversTo(?string $commune): bool
    {
        $list = $this->delivery_communes ?? [];

        return $list === [] || ($commune !== null && in_array($commune, $list, true));
    }

    public const DAYS = [1 => 'Lundi', 2 => 'Mardi', 3 => 'Mercredi', 4 => 'Jeudi', 5 => 'Vendredi', 6 => 'Samedi', 7 => 'Dimanche'];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'banners' => 'array',
            'is_producer' => 'boolean',
            'opening_hours' => 'array',
            'socials' => 'array',
            'is_temporarily_closed' => 'boolean',
            'delivery_communes' => 'array',
            // Vérification (KYB) : numéros chiffrés dans la base
            'rccm_number' => 'encrypted',
            'tax_id' => 'encrypted',
            'id_number' => 'encrypted',
            'documents_data' => 'array',
            'verification_submitted_at' => 'datetime',
            'verification_reviewed_at' => 'datetime',
            'location_confirmed_at' => 'datetime',
            'documents_expiry_notified_at' => 'datetime',
            'trial_used_at' => 'datetime',
            'offers_pickup' => 'boolean',
            'offers_own_delivery' => 'boolean',
            'own_delivery_fee' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }

    /** @return list<string> */
    public function bannerUrls(): array
    {
        return array_map(fn ($p) => Storage::disk('public')->url($p), $this->banners ?? []);
    }

    /** Ouverte en ce moment ? null si les horaires ne sont pas renseignés. Heure de Kinshasa. */
    public function isOpenNow(): ?bool
    {
        if ($this->is_temporarily_closed) {
            return false;
        }
        if (empty($this->opening_hours)) {
            return null;
        }

        $now = now('Africa/Kinshasa');
        $day = $this->opening_hours[(string) $now->dayOfWeekIso] ?? null;
        $time = $now->format('H:i');

        return is_array($day) && ! empty($day['open']) && ! empty($day['close'])
            && $time >= $day['open'] && $time < $day['close'];
    }
}
