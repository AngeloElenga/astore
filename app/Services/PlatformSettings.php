<?php

namespace App\Services;

use App\Models\Setting;

class PlatformSettings
{
    private const KEYS = ['fees', 'fx', 'payment', 'cash', 'delivery', 'payout', 'driver', 'reviews', 'history', 'routing', 'otp', 'features', 'claims'];

    /** Valeurs par défaut (config) recouvertes par celles enregistrées en base. */
    public function all(): array
    {
        $stored = Setting::all()->pluck('value', 'key')->all();

        return array_replace_recursive(config('astore'), $stored);
    }

    public function update(array $changes): array
    {
        $current = $this->all();

        foreach (self::KEYS as $key) {
            if (! array_key_exists($key, $changes)) {
                continue;
            }

            $value = is_array($changes[$key])
                ? array_replace_recursive($current[$key], $changes[$key])
                : $changes[$key];

            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        return $this->all();
    }
}
