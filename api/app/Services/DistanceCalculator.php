<?php

namespace App\Services;

class DistanceCalculator
{
    private const EARTH_RADIUS_KM = 6371.0;

    /** Distance à vol d'oiseau entre deux points GPS, en kilomètres (formule de Haversine). */
    public function km(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return self::EARTH_RADIUS_KM * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
