<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VendorProfile extends Model
{
    protected $fillable = [
        'business_name', 'business_description',
        'street', 'district', 'city', 'latitude', 'longitude',
        'slogan', 'opening_hours', 'whatsapp', 'socials', 'is_temporarily_closed', 'closed_message',
    ];

    public const DAYS = [1 => 'Lundi', 2 => 'Mardi', 3 => 'Mercredi', 4 => 'Jeudi', 5 => 'Vendredi', 6 => 'Samedi', 7 => 'Dimanche'];

    protected function casts(): array
    {
        return [
            'latitude'  => 'float',
            'longitude' => 'float',
            'banners'               => 'array',
            'opening_hours'         => 'array',
            'socials'               => 'array',
            'is_temporarily_closed' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? \Illuminate\Support\Facades\Storage::disk('public')->url($this->logo_path) : null;
    }

    /** @return list<string> */
    public function bannerUrls(): array
    {
        return array_map(fn ($p) => \Illuminate\Support\Facades\Storage::disk('public')->url($p), $this->banners ?? []);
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

        $now  = now('Africa/Kinshasa');
        $day  = $this->opening_hours[(string) $now->dayOfWeekIso] ?? null;
        $time = $now->format('H:i');

        return is_array($day) && ! empty($day['open']) && ! empty($day['close'])
            && $time >= $day['open'] && $time < $day['close'];
    }
}
