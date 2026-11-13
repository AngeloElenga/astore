<?php

namespace App\Routing;

use Illuminate\Support\Facades\Http;

class GoogleRoutesProvider
{
    /** Trajet avec trafic via Google Routes. Retourne null en cas d'échec (l'estimation simple prend le relais). */
    public function route(float $fromLat, float $fromLng, float $toLat, float $toLng, array $rules): ?RouteEstimate
    {
        $key = (string) config('services.google_routes.key');

        if ($key === '') {
            return null;
        }

        $point = fn (float $lat, float $lng) => ['location' => ['latLng' => ['latitude' => $lat, 'longitude' => $lng]]];

        try {
            $response = Http::timeout(8)
                ->withHeaders([
                    'X-Goog-Api-Key'   => $key,
                    'X-Goog-FieldMask' => 'routes.duration,routes.staticDuration,routes.distanceMeters',
                ])
                ->post('https://routes.googleapis.com/directions/v2:computeRoutes', [
                    'origin'            => $point($fromLat, $fromLng),
                    'destination'       => $point($toLat, $toLng),
                    'travelMode'        => 'DRIVE',
                    'routingPreference' => 'TRAFFIC_AWARE',
                ]);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }

        $duration = $response->json('routes.0.duration');

        if (! $response->successful() || ! $duration) {
            return null;
        }

        // Google renvoie les durées en texte, par exemple « 1234s »
        $seconds = (int) rtrim((string) $duration, 's');
        $static  = (int) rtrim((string) $response->json('routes.0.staticDuration', $duration), 's');
        $ratio   = $static > 0 ? $seconds / $static : 1.0;

        $level = match (true) {
            $ratio >= (float) $rules['red_ratio']    => 'red',
            $ratio >= (float) $rules['yellow_ratio'] => 'yellow',
            default                                  => 'green',
        };

        return new RouteEstimate(
            round(((int) $response->json('routes.0.distanceMeters', 0)) / 1000, 2),
            max(1, (int) ceil($seconds / 60)),
            $level,
            'google',
        );
    }
}