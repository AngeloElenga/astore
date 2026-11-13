<?php

namespace App\Services;

use App\Routing\GoogleRoutesProvider;
use App\Routing\RouteEstimate;
use Illuminate\Support\Facades\Cache;

class RoutingService
{
    public function __construct(
        private PlatformSettings $settings,
        private DistanceCalculator $distance,
        private GoogleRoutesProvider $google,
    ) {}

    public function estimate(float $fromLat, float $fromLng, float $toLat, float $toLng): RouteEstimate
    {
        $rules = $this->settings->all()['routing'];

        if ($rules['driver'] === 'google') {
            // Coordonnées arrondies à environ 100 m : un même trajet n'est pas facturé deux fois
            $key = sprintf('route:%.3f,%.3f:%.3f,%.3f', $fromLat, $fromLng, $toLat, $toLng);

            if (is_array($cached = Cache::get($key))) {
                return RouteEstimate::fromArray($cached);
            }

            if ($route = $this->google->route($fromLat, $fromLng, $toLat, $toLng, $rules)) {
                Cache::put($key, $route->toArray(), now()->addMinutes((int) $rules['cache_minutes']));

                return $route;
            }
        }

        return $this->fallback($fromLat, $fromLng, $toLat, $toLng);
    }

    /** Estimation simple : distance à vol d'oiseau × coefficient routier, vitesse moyenne fixe, sans trafic. */
    public function fallback(float $fromLat, float $fromLng, float $toLat, float $toLng): RouteEstimate
    {
        $all   = $this->settings->all();
        $km    = round($this->distance->km($fromLat, $fromLng, $toLat, $toLng) * (float) $all['delivery']['road_factor'], 2);
        $speed = max(1.0, (float) $all['routing']['average_speed_kmh']);

        return new RouteEstimate($km, max(1, (int) ceil($km / $speed * 60)), null, 'estimate');
    }
}