<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Str;

/**
 * La carte d'une boutique, telle qu'elle apparaît dans une liste.
 *
 * Même forme partout : annuaire des boutiques (`GET /vendors`) et boutiques
 * favorites (`GET /me/favorite-vendors`). Le site et l'application peuvent
 * donc afficher les deux listes avec le même composant.
 */
class VendorCard
{
    public static function make(
        User $user,
        bool $featured = false,
        ?float $distanceKm = null,
    ): array {
        $profile = $user->vendorProfile;

        return [
            'id' => $user->id,
            // Le nom de la boutique, ou celui du compte si le profil n'existe pas encore
            'businessName' => $profile?->business_name ?? $user->name,
            'slogan' => $profile?->slogan,
            'description' => Str::limit((string) $profile?->business_description, 140),
            'logo' => $profile?->logoUrl(),
            'banner' => $profile?->bannerUrls()[0] ?? null,
            'district' => $profile?->district,
            'city' => $profile?->city,
            'rating' => [
                'average' => $user->rating_average !== null ? (float) $user->rating_average : null,
                'count' => (int) $user->rating_count,
            ],
            'productsCount' => (int) ($user->products_count ?? 0),
            'featured' => $featured,
            'verification' => $profile?->verification_tier ?? 'unverified',
            // Producteur (agriculteur, éleveur…) qui vend sa propre production
            'isProducer' => (bool) ($profile?->is_producer ?? false),
            'productionPlace' => $profile?->production_place,
            'isOpenNow' => (bool) $profile?->isOpenNow(),
            'isTemporarilyClosed' => (bool) $profile?->is_temporarily_closed,
            'distanceKm' => $distanceKm,
        ];
    }
}
