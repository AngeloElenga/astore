<?php

namespace App\Support;

use App\Services\PlatformSettings;
use Illuminate\Contracts\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Villes de la RDC où AStore peut ouvrir, avec leurs communes et leur centre (pour la carte).
 *
 * Kinshasa est la ville de départ. Les autres s'ouvrent dans Admin → Paramètres → Villes, quand l'interrupteur
 * « multi_city » est allumé. Tant qu'il est éteint, tout fonctionne comme avant : une seule ville, Kinshasa.
 * Pour ajouter une ville, on l'ajoute ici avec ses communes (à vérifier sur place avant de l'ouvrir).
 */
final class Cities
{
    public const DEFAULT = 'Kinshasa';

    /** @var array<string, array{communes: list<string>, lat: float, lng: float, province: string}> */
    public const CATALOG = [
        'Kinshasa' => ['province' => 'Kinshasa', 'lat' => -4.3217, 'lng' => 15.3125, 'communes' => Communes::KINSHASA],
        'Lubumbashi' => ['province' => 'Haut-Katanga', 'lat' => -11.6609, 'lng' => 27.4794, 'communes' => ['Annexe', 'Kamalondo', 'Kampemba', 'Katuba', 'Kenya', 'Lubumbashi', 'Ruashi']],
        'Goma' => ['province' => 'Nord-Kivu', 'lat' => -1.6792, 'lng' => 29.2228, 'communes' => ['Goma', 'Karisimbi']],
        'Bukavu' => ['province' => 'Sud-Kivu', 'lat' => -2.5083, 'lng' => 28.8608, 'communes' => ['Bagira', 'Ibanda', 'Kadutu']],
        'Kisangani' => ['province' => 'Tshopo', 'lat' => 0.5153, 'lng' => 25.1910, 'communes' => ['Kabondo', 'Kisangani', 'Lubunga', 'Makiso', 'Mangobo', 'Tshopo']],
        'Mbuji-Mayi' => ['province' => 'Kasaï-Oriental', 'lat' => -6.1360, 'lng' => 23.5898, 'communes' => ['Bipemba', 'Dibindi', 'Diulu', 'Kanshi', 'Muya']],
        'Kananga' => ['province' => 'Kasaï-Central', 'lat' => -5.8962, 'lng' => 22.4166, 'communes' => ['Kananga', 'Katoka', 'Lukonga', 'Ndesha', 'Nganza']],
        'Matadi' => ['province' => 'Kongo-Central', 'lat' => -5.8167, 'lng' => 13.4500, 'communes' => ['Matadi', 'Mvuzi', 'Nzanza']],
        'Boma' => ['province' => 'Kongo-Central', 'lat' => -5.8500, 'lng' => 13.0500, 'communes' => ['Kabondo', 'Kalamu', 'Nzadi']],
        'Kolwezi' => ['province' => 'Lualaba', 'lat' => -10.7148, 'lng' => 25.4667, 'communes' => ['Dilala', 'Manika']],
        'Likasi' => ['province' => 'Haut-Katanga', 'lat' => -10.9814, 'lng' => 26.7333, 'communes' => ['Kikula', 'Likasi', 'Panda', 'Shituru']],
        'Kikwit' => ['province' => 'Kwilu', 'lat' => -5.0410, 'lng' => 18.8162, 'communes' => ['Kazamba', 'Lukemi', 'Lukolela', 'Nzinda']],
        'Bunia' => ['province' => 'Ituri', 'lat' => 1.5594, 'lng' => 30.2522, 'communes' => ['Mbunya', 'Nyakasanza', 'Shari']],
        'Mbandaka' => ['province' => 'Équateur', 'lat' => 0.0487, 'lng' => 18.2603, 'communes' => ['Mbandaka', 'Wangata']],
        'Kindu' => ['province' => 'Maniema', 'lat' => -2.9437, 'lng' => 25.9224, 'communes' => ['Alunguli', 'Kasuku', 'Mikelenge']],
    ];

    /** Plusieurs villes ouvertes ? (interrupteur « multi_city ») */
    public static function multi(?array $settings = null): bool
    {
        $settings ??= app(PlatformSettings::class)->all();

        return (bool) ($settings['features']['multi_city'] ?? false);
    }

    /**
     * Villes où l'on peut acheter et livrer en ce moment. Interrupteur éteint : Kinshasa seulement.
     *
     * @return list<string>
     */
    public static function enabled(?array $settings = null): array
    {
        $settings ??= app(PlatformSettings::class)->all();
        if (! self::multi($settings)) {
            return [self::DEFAULT];
        }

        $list = array_values(array_filter(
            array_map(fn ($c) => self::normalize((string) $c), (array) ($settings['cities']['enabled'] ?? [])),
        ));

        return $list === [] ? [self::DEFAULT] : array_values(array_unique($list));
    }

    /** Nom exact d'une ville du catalogue (« lubumbashi », « Mbuji Mayi »… → « Lubumbashi », « Mbuji-Mayi »), ou null. */
    public static function normalize(?string $name): ?string
    {
        if (! filled($name)) {
            return null;
        }
        $key = self::key($name);
        foreach (array_keys(self::CATALOG) as $city) {
            if (self::key($city) === $key) {
                return $city;
            }
        }

        return in_array($key, ['kin', 'kinshasa rdc', 'kinshasa drc', 'ville de kinshasa'], true) ? self::DEFAULT : null;
    }

    /** Ville d'une boutique, d'un livreur ou d'une adresse : ce qui est connu, sinon Kinshasa. */
    public static function of(?string $name): string
    {
        return self::normalize($name) ?? self::DEFAULT;
    }

    /** @return list<string> */
    public static function communes(?string $city): array
    {
        return self::CATALOG[self::of($city)]['communes'];
    }

    /** Liste publique : villes ouvertes, leurs communes et le centre de la carte. */
    public static function publicList(?array $settings = null): array
    {
        return array_map(fn (string $city) => [
            'name' => $city,
            'province' => self::CATALOG[$city]['province'],
            'communes' => self::CATALOG[$city]['communes'],
            'center' => ['latitude' => self::CATALOG[$city]['lat'], 'longitude' => self::CATALOG[$city]['lng']],
        ], self::enabled($settings));
    }

    /**
     * Ville choisie par le visiteur (paramètre « city » ou en-tête X-City), parmi les villes ouvertes.
     * Interrupteur éteint : null (aucun filtre, tout est à Kinshasa). Ville absente ou fermée : Kinshasa.
     */
    public static function requested(?Request $request = null, ?array $settings = null): ?string
    {
        $settings ??= app(PlatformSettings::class)->all();
        if (! self::multi($settings)) {
            return null;
        }
        $request ??= request();
        $city = self::normalize((string) ($request->query('city') ?? $request->header('X-City') ?? ''));

        return $city !== null && in_array($city, self::enabled($settings), true) ? $city : self::DEFAULT;
    }

    /**
     * Filtre une requête sur les fiches boutique (vendor_profiles) : les boutiques de cette ville.
     * Une ville non reconnue compte pour Kinshasa (comme Cities::of), pour ne perdre aucune boutique existante.
     */
    public static function whereCity(Builder $profiles, string $city, string $column = 'city'): Builder
    {
        if ($city !== self::DEFAULT) {
            return $profiles->where($column, $city);
        }
        $others = array_values(array_diff(array_keys(self::CATALOG), [self::DEFAULT]));

        return $profiles->where(fn ($q) => $q->whereNull($column)->orWhereNotIn($column, $others));
    }

    private static function key(string $s): string
    {
        return Str::of($s)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', ' ')->trim()->toString();
    }
}
