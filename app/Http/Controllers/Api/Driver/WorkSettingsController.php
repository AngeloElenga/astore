<?php

namespace App\Http\Controllers\Api\Driver;

use App\Http\Controllers\Controller;
use App\Support\Cities;
use App\Support\Communes;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Communes et créneaux de travail du livreur : il ne reçoit que les courses qui lui conviennent. */
class WorkSettingsController extends Controller
{
    public function show(Request $request)
    {
        $p = $request->user()->driverProfile;

        $city = $p?->workCity() ?? Cities::DEFAULT;

        return response()->json([
            'city' => $city,
            'cities' => Cities::enabled(),
            'communes' => Communes::of($city),
            'zones' => $p?->zones ?? [],
            'schedule' => (object) ($p?->schedule ?? []),
            'onShift' => $p?->onShift() ?? true,
        ]);
    }

    public function update(Request $request)
    {
        // Plusieurs villes ouvertes : le livreur choisit sa ville, ses communes sont celles de cette ville
        $city = Cities::normalize($request->input('city')) ?? $request->user()->driverProfile?->workCity() ?? Cities::DEFAULT;
        $data = $request->validate([
            'city' => ['sometimes', 'nullable', 'string', function (string $attribute, mixed $value, \Closure $fail) {
                if ($value !== null && ! in_array(Cities::normalize((string) $value), Cities::enabled(), true)) {
                    $fail('AStore n’est pas encore ouvert dans cette ville.');
                }
            }],
            'zones' => ['present', 'array', 'max:24'],
            'zones.*' => [Communes::rule($city)],
            'schedule' => ['present', 'array'],
            'schedule.*' => ['array', 'max:3'],
            'schedule.*.*' => ['array', 'size:2'],
            'schedule.*.*.*' => ['date_format:H:i'],
        ]);

        $schedule = [];
        foreach ($data['schedule'] as $day => $slots) {
            if (! in_array((int) $day, range(1, 7), true)) {
                throw ValidationException::withMessages(['schedule' => ['Jour invalide.']]);
            }
            foreach ($slots as [$from, $to]) {
                if ($from >= $to) {
                    throw ValidationException::withMessages(['schedule' => ["Créneau invalide : {$from} – {$to} (l'heure de fin doit être après le début)."]]);
                }
            }
            if ($slots) {
                $schedule[(string) (int) $day] = array_values($slots);
            }
        }

        $profile = $request->user()->driverProfile;
        abort_unless($profile, 409, 'Complétez d’abord votre profil livreur.');
        $profile->update([
            'zones' => array_values(array_unique($data['zones'])) ?: null,
            'schedule' => $schedule ?: null,
            'city' => $request->has('city') ? $city : $profile->city,
        ]);

        return $this->show($request);
    }
}
