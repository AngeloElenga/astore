<?php

namespace App\Services\Ai;

/**
 * Aide le vendeur à présenter sa boutique : à partir de ce qu'il vend et de quelques mots, propose
 * une description qui donne envie (et reste honnête), un slogan court, et des conseils concrets pour
 * mieux vendre sur AStore. Le vendeur relit et modifie toujours avant d'enregistrer.
 */
class ShopAssistant
{
    public function __construct(private AiClient $ai) {}

    /**
     * @param  list<string>  $categories  catégories de ses produits déjà en ligne
     * @param  list<string>  $products  quelques noms de produits déjà en ligne
     * @return array{description: string, slogan: string, tips: list<string>}
     */
    public function draft(string $name, ?string $sells, ?string $district, ?string $current, array $categories, array $products): array
    {
        $system = <<<'TXT'
Tu aides des commerçants de Kinshasa (RDC) à présenter leur boutique sur AStore, une place de marché en ligne
où les clients commandent et se font livrer à domicile par des livreurs.
Écris en français simple, chaleureux et professionnel, compréhensible par tous. Pas d'emojis, pas de majuscules criardes.
Sois honnête : n'invente jamais une information (années d'existence, prix, marques, garanties, horaires, prix bas)
que le vendeur n'a pas donnée. Ne mets aucun numéro de téléphone, aucun lien, aucun prix.
TXT;

        $prompt = "Boutique à présenter.\n"
            ."Nom : {$name}\n"
            .'Ce que le vendeur dit vendre ou vouloir mettre en avant : '.($sells ?: '(rien de précis)')."\n"
            .'Quartier / commune : '.($district ?: '(non précisé)')."\n"
            .($categories ? 'Catégories de ses produits en ligne : '.implode(', ', $categories)."\n" : '')
            .($products ? 'Quelques produits en ligne : '.implode(', ', $products)."\n" : '')
            .($current ? "Description actuelle (à améliorer, garde les informations vraies qu'elle contient) : {$current}\n" : '')
            ."\nRéponds en JSON avec exactement ces clés :\n"
            ."{\"description\": \"4 à 6 phrases, 900 caractères maximum : ce que la boutique propose, pour qui, ce qui la rend fiable, "
            ."et une invitation à commander avec livraison à domicile\", "
            ."\"slogan\": \"une phrase d'accroche de 70 caractères maximum\", "
            ."\"tips\": [\"5 conseils courts et concrets (une phrase chacun) pour vendre plus sur AStore avec CE type de produits : "
            ."photos à la lumière du jour, prix et stock à jour, répondre vite aux commandes et aux avis, promotions, horaires, "
            ."produits phares, mots-clés en lingala…\"]}";

        $data = $this->ai->json($system, $prompt);

        $tips = array_values(array_slice(array_filter(array_map(
            fn ($t) => is_string($t) ? mb_substr(trim($t), 0, 220) : null,
            (array) ($data['tips'] ?? []),
        )), 0, 6));

        return [
            'description' => mb_substr(trim((string) ($data['description'] ?? '')), 0, 1000),
            'slogan' => mb_substr(trim((string) ($data['slogan'] ?? ''), " \"«»"), 0, 80),
            'tips' => $tips,
        ];
    }
}
