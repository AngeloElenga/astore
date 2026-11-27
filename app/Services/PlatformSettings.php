<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;

class PlatformSettings
{
    private const KEYS = ['fees', 'fx', 'payment', 'cash', 'delivery', 'payout', 'driver', 'reviews', 'history', 'routing', 'otp', 'features', 'claims', 'notifications', 'company', 'ai', 'referral', 'offers', 'group_buy', 'loyalty', 'delivery_pass', 'driver_levels', 'surge', 'promo_popup', 'deposit', 'cities'];

    /** Listes remplacées en entier (une fusion garderait les éléments supprimés par l'admin). */
    private const LISTS = ['surge.windows', 'driver_levels.levels', 'delivery_pass.communes', 'delivery.size_classes.bulky.vehicles', 'delivery.size_classes.xl.vehicles', 'cities.enabled'];

    /** Valeurs par défaut (config) recouvertes par celles enregistrées en base. */
    public function all(): array
    {
        $stored = Setting::all()->pluck('value', 'key')->all();
        $merged = array_replace_recursive(config('astore'), $stored);

        foreach (self::LISTS as $path) {
            if (Arr::has($stored, $path)) {
                Arr::set($merged, $path, array_values((array) Arr::get($stored, $path)));
            }
        }

        return $merged;
    }

    public function update(array $changes): array
    {
        $current = $this->all();

        foreach (self::KEYS as $key) {
            if (! array_key_exists($key, $changes)) {
                continue;
            }

            $value = is_array($changes[$key])
                ? array_replace_recursive($current[$key] ?? [], $changes[$key])
                : $changes[$key];

            foreach (self::LISTS as $path) {
                [$root, $sub] = explode('.', $path, 2);
                if ($root === $key && is_array($changes[$key]) && Arr::has($changes[$key], $sub)) {
                    Arr::set($value, $sub, array_values((array) Arr::get($changes[$key], $sub)));
                }
            }

            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        Cache::forget('public_info');   // les pages publiques reprennent les nouvelles valeurs

        return $this->all();
    }
}
