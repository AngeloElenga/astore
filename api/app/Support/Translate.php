<?php

namespace App\Support;

use App\Models\User;
use App\Services\PlatformSettings;

/**
 * Traduction des messages envoyés par le serveur (notifications, push, SMS, e-mails) en lingala, en swahili,
 * et, quand leur interrupteur est allumé, en anglais, en portugais et en espagnol.
 *
 * Le français reste la langue de référence : les messages sont écrits et enregistrés en français, puis
 * traduits au moment de l'envoi ou de l'affichage, dans la langue de la personne qui les reçoit.
 * Dictionnaires : resources/i18n/{ln,sw,en,pt,es}.json. Une clé peut contenir des emplacements {1}, {2}…
 * (nom de boutique, numéro de commande, montant…) qui sont recopiés tels quels dans la traduction.
 * Un message sans traduction connue reste en français, phrase par phrase.
 */
final class Translate
{
    public const LOCALES = ['fr', 'ln', 'sw', 'en', 'pt', 'es'];

    /** Langues qui s'allument dans les Paramètres (interrupteurs lang_en, lang_pt, lang_es). */
    public const OPTIONAL = ['en', 'pt', 'es'];

    private static ?string $current = null;

    /** @var list<string>|null langues ouvertes, relues à chaque requête (et chaque minute dans les tâches de fond) */
    private static ?array $available = null;

    private static int $availableAt = 0;

    /** @var array<string, array{exact: array<string,string>, patterns: list<array{0:string,1:string}>}> */
    private static array $dictionaries = [];

    /** Langue reconnue et ouverte, sinon le français (« en-US » → « en » si l'anglais est allumé). */
    public static function normalize(?string $locale): string
    {
        $locale = strtolower(substr(trim((string) $locale), 0, 2));

        return in_array($locale, self::available(), true) ? $locale : 'fr';
    }

    /**
     * Langues proposées en ce moment : français, lingala, swahili, plus l'anglais, le portugais et l'espagnol
     * quand leur interrupteur est allumé.
     *
     * @return list<string>
     */
    public static function available(): array
    {
        if (self::$available !== null && time() - self::$availableAt < 60) {
            return self::$available;
        }
        self::$availableAt = time();
        try {
            $features = app(PlatformSettings::class)->all()['features'] ?? [];
        } catch (\Throwable) {
            $features = [];   // base indisponible (installation, migration) : langues de base seulement
        }

        return self::$available = array_values(array_filter(
            self::LOCALES,
            fn (string $l) => ! in_array($l, self::OPTIONAL, true) || (bool) ($features["lang_{$l}"] ?? false),
        ));
    }

    /** Relit les interrupteurs de langue (début de chaque requête, après un changement de réglage). */
    public static function refresh(): void
    {
        self::$available = null;
    }

    /**
     * Première langue ouverte demandée par le navigateur (en-tête Accept-Language : « pt-AO,pt;q=0.9,en;q=0.8 »),
     * ou null si aucune ne l'est.
     */
    public static function fromAcceptLanguage(?string $header): ?string
    {
        if (! filled($header)) {
            return null;
        }
        $wanted = [];
        foreach (explode(',', (string) $header) as $i => $part) {
            [$tag, $q] = array_pad(explode(';q=', trim($part)), 2, '1');
            $code = strtolower(substr(trim($tag), 0, 2));
            if ($code !== '' && ! isset($wanted[$code])) {
                $wanted[$code] = (float) $q - $i / 1000;   // à poids égal, l'ordre du navigateur compte
            }
        }
        arsort($wanted);
        foreach (array_keys($wanted) as $code) {
            if (in_array($code, self::available(), true)) {
                return $code;
            }
        }

        return null;
    }

    /** Langue de la requête en cours (en-tête X-Locale envoyé par le site). */
    public static function setCurrent(?string $locale): void
    {
        self::$current = $locale === null ? null : self::normalize($locale);
    }

    public static function current(): string
    {
        return self::$current ?? 'fr';
    }

    /** La langue affichée en ce moment sur le site de cette personne, sinon celle de son compte. */
    public static function for(?User $user): string
    {
        return self::$current ?? ($user ? $user->messageLocale() : 'fr');
    }

    public static function text(?string $text, ?string $locale = null): ?string
    {
        $locale = self::normalize($locale ?? self::current());

        if ($text === null || trim($text) === '' || $locale === 'fr') {
            return $text;
        }

        $dictionary = self::dictionary($locale);
        $clean = self::clean($text);

        if (($whole = self::one($clean, $dictionary)) !== null) {
            return $whole;
        }

        // Phrase par phrase ; un morceau peut couvrir plusieurs « phrases » quand un nom contient un point (« Av. »)
        $parts = preg_split('/(?<=[.!?…]) /u', $clean) ?: [$clean];
        $count = count($parts);
        if ($count < 2) {
            return $text;
        }

        $out = [];
        for ($i = 0; $i < $count;) {
            $matched = false;
            for ($j = $i; $j < $count; $j++) {
                if ($i === 0 && $j === $count - 1) {
                    continue;
                }
                $translated = self::one(implode(' ', array_slice($parts, $i, $j - $i + 1)), $dictionary);
                if ($translated !== null) {
                    $out[] = $translated;
                    $i = $j + 1;
                    $matched = true;
                    break;
                }
            }
            if (! $matched) {
                $out[] = $parts[$i++];
            }
        }

        return implode(' ', $out);
    }

    /** Pour les tests et après une mise à jour des dictionnaires. */
    public static function flush(): void
    {
        self::$dictionaries = [];
        self::$available = null;
    }

    private static function one(string $text, array $dictionary): ?string
    {
        if (isset($dictionary['exact'][$text])) {
            return $dictionary['exact'][$text];
        }

        foreach ($dictionary['patterns'] as [$regex, $target]) {
            if (preg_match($regex, $text, $m)) {
                return preg_replace_callback('/\{(\d)\}/', function ($p) use ($m, $dictionary) {
                    $value = trim((string) ($m['p'.$p[1]] ?? ''));

                    // Un morceau connu (« par le client », « aujourd'hui à 14h00 »…) est traduit lui aussi
                    return $value === '' ? $value : (self::one($value, $dictionary) ?? $value);
                }, $target);
            }
        }

        return null;
    }

    private static function clean(string $text): string
    {
        $text = trim(preg_replace('/\s+/u', ' ', str_replace(['’', "\u{00A0}", "\u{202F}"], ["'", ' ', ' '], $text)));

        // « Av. Kasa-Vubu », « Ets. Mbala » : ce point-là ne termine pas une phrase
        return preg_replace('/\b(Av|Ave|Bd|Blvd|Ets|Éts|St|Ste|Dr|Mme|Mlle|Me|M|No|Réf|Q|C)\. /u', "\$1.\u{00A0}", $text);
    }

    private static function dictionary(string $locale): array
    {
        if (isset(self::$dictionaries[$locale])) {
            return self::$dictionaries[$locale];
        }

        $file = resource_path("i18n/{$locale}.json");
        $entries = is_file($file) ? (json_decode((string) file_get_contents($file), true) ?: []) : [];

        $exact = [];
        $patterns = [];
        foreach ($entries as $source => $target) {
            if (! is_string($target) || $target === '') {
                continue;
            }
            $source = self::clean((string) $source);

            if (! preg_match('/\{\d\}/', $source)) {
                $exact[$source] = $target;

                continue;
            }

            $pieces = preg_split('/\{(\d)\}/', $source, -1, PREG_SPLIT_DELIM_CAPTURE);
            $regex = '';
            $fixed = 0;
            $seen = [];
            foreach ($pieces as $k => $piece) {
                if ($k % 2 === 0) {
                    $regex .= preg_quote($piece, '/');
                    $fixed += mb_strlen($piece);
                } elseif (! isset($seen[$piece])) {
                    // Un emplacement ne déborde jamais sur la phrase suivante
                    $regex .= "(?<p{$piece}>(?:(?![.!?…] ).)+?)";
                    $seen[$piece] = true;
                }
            }
            $patterns[] = ['/^'.$regex.'$/su', $target, $fixed];
        }

        // Le motif le plus précis (le plus de texte fixe) passe en premier
        usort($patterns, fn ($a, $b) => $b[2] <=> $a[2]);

        return self::$dictionaries[$locale] = [
            'exact' => $exact,
            'patterns' => array_map(fn ($p) => [$p[0], $p[1]], $patterns),
        ];
    }
}
