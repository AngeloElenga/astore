<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Product;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Quand une recherche ne trouve rien :
 *  1. correction d'orthographe gratuite, à partir des mots réellement présents dans le catalogue (« ri » → « riz ») ;
 *  2. si l'interrupteur « IA : recherche » est allumé, l'IA traduit l'intention (lingala, argot, fautes lourdes :
 *     « mbisi » → poisson, « loso » → riz). Réponse mémorisée 7 jours : une même recherche ne coûte qu'une fois.
 */
class SearchCorrector
{
    public function __construct(private PlatformSettings $settings) {}

    /** @return array<int, array{0: string[], 1: bool, 2: string, 3: string}>  [mots, un seul suffit ?, source, libellé] */
    public function alternatives(string $search): array
    {
        $out = [];

        $words     = preg_split('/\s+/', trim($search));
        $corrected = array_map(fn ($w) => $this->closest($w) ?? $w, $words);
        if (array_map([$this, 'norm'], $corrected) !== array_map([$this, 'norm'], $words)) {
            $out[] = [$corrected, false, 'spelling', implode(' ', $corrected)];
        }

        if ($this->settings->all()['features']['ai_search'] ?? false) {
            $terms = $this->aiTerms($search);
            if ($terms) {
                $out[] = [$terms, true, 'ai', implode(', ', array_slice($terms, 0, 3))];
            }
        }

        return $out;
    }

    private function norm(string $s): string
    {
        return Str::lower(Str::ascii($s));
    }

    /** Vocabulaire du catalogue (noms de produits et de catégories), mémorisé une heure. */
    private function vocabulary(): array
    {
        return Cache::remember('search_vocabulary', 3600, function () {
            $text = Product::purchasable()->latest('id')->limit(3000)->pluck('name')
                ->merge(Category::where('is_active', true)->pluck('name'))
                ->implode(' ');

            $words = [];
            foreach (preg_split('/[^\p{L}\p{N}]+/u', $text) as $w) {
                if (mb_strlen($w) >= 3) {
                    $words[$this->norm($w)] = mb_strtolower($w);
                }
            }

            return $words;   // forme normalisée => forme affichée
        });
    }

    private function closest(string $word): ?string
    {
        $n = $this->norm($word);
        if (mb_strlen($n) < 3) {
            return null;
        }

        $vocab = $this->vocabulary();
        if (isset($vocab[$n])) {
            // Déjà juste ; on rétablit seulement les accents du catalogue (« parfume » → « parfumé »)
            return $vocab[$n] === mb_strtolower($word) ? null : $vocab[$n];
        }

        $max  = strlen($n) <= 4 ? 1 : (strlen($n) <= 8 ? 2 : 3);
        $best = null;
        $dist = PHP_INT_MAX;

        foreach ($vocab as $candidate => $display) {
            if (abs(strlen($candidate) - strlen($n)) > $max) {
                continue;
            }
            $d = levenshtein($n, $candidate);
            if ($d < $dist || ($d === $dist && $best !== null && strlen($candidate) < strlen($best))) {
                $dist = $d;
                $best = $candidate;
            }
        }

        return $best !== null && $dist <= $max ? $vocab[$best] : null;
    }

    private function aiTerms(string $search): array
    {
        $key = 'ai_search_' . md5($this->norm($search));

        if (Cache::has($key)) {
            return Cache::get($key);
        }

        try {
            $data = app(AiClient::class)->json(
                "Tu aides la recherche d'une place de marché à Kinshasa (RDC). Les clients écrivent en français, en lingala, "
                    . "en swahili ou avec des fautes. Traduis leur recherche en mots-clés français simples, comme on nommerait le produit en boutique.",
                "Recherche du client : « {$search} »\nRéponds en JSON : {\"terms\": [\"3 à 6 mots ou expressions courtes en français, du plus probable au moins probable\"]}",
                [],
                200,
            );
        } catch (AiException) {
            return [];   // pas mémorisé : on réessaiera plus tard
        }

        $terms = array_values(array_slice(array_filter(array_map(
            fn ($t) => is_string($t) ? mb_substr(trim($t), 0, 40) : null,
            (array) ($data['terms'] ?? []),
        )), 0, 6));

        Cache::put($key, $terms, now()->addDays(7));

        return $terms;
    }
}
