<?php

namespace App\Services\Ai;

use App\Models\Category;
use App\Models\CategoryAttribute;

/**
 * Aide le vendeur à rédiger sa fiche : à partir d'un nom, de quelques notes et/ou d'une photo,
 * propose un nom clair, une description vendeuse et honnête, et remplit les caractéristiques prévues
 * pour la catégorie. Le vendeur relit et modifie toujours avant d'enregistrer.
 */
class ProductAssistant
{
    public function __construct(private AiClient $ai) {}

    public function draft(?string $name, ?int $categoryId, ?string $notes, ?array $image, array $categories): array
    {
        $category   = $categoryId ? Category::find($categoryId) : null;
        $attributes = $category
            ? CategoryAttribute::where('category_id', $category->id)->where('is_variant', false)->orderBy('position')->get()
            : collect();

        $attrLines = $attributes->map(fn ($a) => "- {$a->key} ({$a->name}" . ($a->unit ? ", en {$a->unit}" : '') . ', ' . match ($a->type) {
            'select' => 'une valeur parmi : ' . implode(' | ', $a->options ?? []),
            'number' => 'un nombre',
            default  => 'texte court',
        } . ')')->implode("\n");

        $system = <<<TXT
Tu aides des commerçants de Kinshasa (RDC) à présenter leurs produits sur AStore, une place de marché en ligne.
Écris en français simple, clair et chaleureux, compréhensible par tous. Pas d'emojis, pas de majuscules criardes.
Sois honnête : n'invente jamais une caractéristique (marque, garantie, origine, composition) qui n'est ni visible sur la photo
ni donnée par le vendeur. Si une information manque, laisse le champ vide.
Ne mentionne aucun prix, aucun numéro de téléphone, aucun lien.
TXT;

        $prompt = "Produit à présenter.\n"
            . 'Nom donné par le vendeur : ' . ($name ?: '(aucun)') . "\n"
            . 'Notes du vendeur : ' . ($notes ?: '(aucune)') . "\n"
            . ($category ? "Catégorie : {$category->name}\n" : "Catégories possibles (choisis la plus juste) : " . implode(', ', $categories) . "\n")
            . ($image ? "Si une photo du produit est jointe, décris ce que tu vois réellement ; sinon, base-toi seulement sur le texte.\n" : '')
            . ($attrLines ? "\nCaractéristiques à remplir quand c'est possible :\n{$attrLines}\n" : '')
            . "\nRéponds en JSON avec exactement ces clés :\n"
            . "{\"name\": \"nom clair et précis, 80 caractères max\", "
            . "\"description\": \"3 à 5 phrases : ce que c'est, à quoi ça sert, ses points forts réels, conseils d'utilisation ou d'entretien\", "
            . "\"category\": \"nom exact d'une catégorie de la liste, ou null\", "
            . "\"specs\": {\"clé\": \"valeur\"}, "
            . "\"keywords\": [\"5 à 8 mots que les clients taperaient pour le trouver, y compris en lingala ou en orthographe courante\"]}";

        $data = $this->ai->json($system, $prompt, $image ? [$image] : []);

        // On ne garde que ce qui est valide pour AStore (clés connues, valeurs autorisées)
        $specs = [];
        foreach ($attributes as $attr) {
            $value = $data['specs'][$attr->key] ?? null;
            if ($value === null || $value === '' || is_array($value)) {
                continue;
            }
            $value = trim((string) $value);
            if ($attr->type === 'select') {
                $match = collect($attr->options ?? [])->first(fn ($o) => mb_strtolower($o) === mb_strtolower($value));
                if ($match === null) {
                    continue;
                }
                $value = $match;
            }
            if ($attr->type === 'number' && ! is_numeric(str_replace(',', '.', $value))) {
                continue;
            }
            $specs[$attr->key] = $attr->type === 'number' ? str_replace(',', '.', $value) : mb_substr($value, 0, 100);
        }

        return [
            'name'        => mb_substr(trim((string) ($data['name'] ?? $name ?? '')), 0, 120),
            'description' => mb_substr(trim((string) ($data['description'] ?? '')), 0, 2000),
            'category'    => is_string($data['category'] ?? null) ? $data['category'] : null,
            'specs'       => $specs,
            'keywords'    => array_values(array_slice(array_filter(array_map(fn ($k) => is_string($k) ? mb_substr(trim($k), 0, 40) : null, (array) ($data['keywords'] ?? []))), 0, 8)),
        ];
    }
}
