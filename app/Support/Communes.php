<?php

namespace App\Support;

use Illuminate\Support\Str;

/** Les 24 communes de Kinshasa : zones de travail des livreurs et zones de livraison des boutiques. */
class Communes
{
    public const KINSHASA = [
        'Bandalungwa', 'Barumbu', 'Bumbu', 'Gombe', 'Kalamu', 'Kasa-Vubu', 'Kimbanseke', 'Kinshasa',
        'Kintambo', 'Kisenso', 'Lemba', 'Limete', 'Lingwala', 'Makala', 'Maluku', 'Masina',
        'Matete', 'Mont-Ngafula', 'Ndjili', 'Ngaba', 'Ngaliema', 'Ngiri-Ngiri', 'Nsele', 'Selembao',
    ];

    /** Variantes d'écriture courantes → commune */
    private const ALIASES = [
        'bandal' => 'Bandalungwa', 'kasavubu' => 'Kasa-Vubu', 'kasa vubu' => 'Kasa-Vubu', 'mont ngafula' => 'Mont-Ngafula',
        'mont-amba' => 'Lemba', 'n djili' => 'Ndjili', 'ndjili' => 'Ndjili', 'n\'djili' => 'Ndjili', 'ngiri ngiri' => 'Ngiri-Ngiri',
        'la gombe' => 'Gombe', 'binza' => 'Ngaliema', 'ma campagne' => 'Ngaliema', 'kingasani' => 'Kimbanseke',
        'righini' => 'Lemba', 'matonge' => 'Kalamu', 'victoire' => 'Kalamu', 'yolo' => 'Kalamu', 'kingabwa' => 'Limete',
        'debonhomme' => 'Matete', 'masina petro congo' => 'Masina', 'kimbangu' => 'Kalamu',
    ];

    private static function key(string $s): string
    {
        return Str::of($s)->ascii()->lower()->replaceMatches('/[^a-z0-9\']+/', ' ')->trim()->toString();
    }

    /** Nom exact d'une commune, ou null. */
    public static function normalize(?string $name): ?string
    {
        if (! filled($name)) {
            return null;
        }
        $k = self::key($name);
        foreach (self::KINSHASA as $c) {
            if (self::key($c) === $k) {
                return $c;
            }
        }

        return self::ALIASES[$k] ?? null;
    }

    /** Devine la commune dans une adresse écrite librement (« Limete 7e rue », « Q. Matonge, Kalamu »…). */
    public static function guess(?string ...$texts): ?string
    {
        $text = ' '.self::key(implode(' ', array_filter($texts))).' ';
        if (trim($text) === '') {
            return null;
        }
        // Les noms de commune d'abord (les plus longs en premier : « Ngiri-Ngiri » avant « Kinshasa »)
        $names = self::KINSHASA;
        usort($names, fn ($a, $b) => strlen($b) <=> strlen($a));
        foreach ($names as $c) {
            if (str_contains($text, ' '.self::key($c).' ')) {
                return $c;
            }
        }
        foreach (self::ALIASES as $alias => $c) {
            if (str_contains($text, ' '.$alias.' ')) {
                return $c;
            }
        }

        return null;
    }

    /** Règle de validation : une liste de communes valides. */
    public static function rule(): string
    {
        return 'in:'.implode(',', self::KINSHASA);
    }
}
