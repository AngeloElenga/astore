<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Caractéristiques de départ par catégorie. Sans risque : n'ajoute que ce qui manque.
 * php artisan db:seed --class=CategoryAttributeSeeder
 */
class CategoryAttributeSeeder extends Seeder
{
    public function run(): void
    {
        $sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
        $shoes = array_map('strval', range(35, 46));
        $colors = ['Noir', 'Blanc', 'Gris', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange', 'Rose', 'Violet', 'Marron', 'Beige', 'Doré', 'Argenté', 'Multicolore'];

        $presets = [
            'mode' => ['Mode', [
                ['Taille', 'select', $sizes, null, false, true],
                ['Couleur', 'select', $colors, null, false, true],
                ['Pointure', 'select', $shoes, null, false, false],
                ['Matière', 'text', null, null, false, false],
                ['Genre', 'select', ['Homme', 'Femme', 'Enfant', 'Mixte'], null, false, false],
                ['Marque', 'text', null, null, false, false],
            ]],
            'chaussures' => ['Chaussures', [
                ['Pointure', 'select', $shoes, null, false, true],
                ['Couleur', 'select', $colors, null, false, true],
                ['Genre', 'select', ['Homme', 'Femme', 'Enfant', 'Mixte'], null, false, false],
                ['Marque', 'text', null, null, false, false],
                ['Matière', 'text', null, null, false, false],
            ]],
            'vehicules' => ['Véhicules', [
                ['Marque', 'text', null, null, true, false],
                ['Modèle', 'text', null, null, true, false],
                ['Année', 'number', null, null, true, false],
                ['Kilométrage', 'number', null, 'km', true, false],
                ['Carburant', 'select', ['Essence', 'Diesel', 'Hybride', 'Électrique', 'GPL'], null, true, false],
                ['Boîte de vitesses', 'select', ['Manuelle', 'Automatique'], null, true, false],
                ['Couleur', 'select', $colors, null, false, false],
                ['Nombre de portes', 'number', null, null, false, false],
                ['Climatisation', 'select', ['Oui', 'Non'], null, false, false],
                ['Dédouané', 'select', ['Oui', 'Non', 'En cours'], null, false, false],
            ]],
            'electronique' => ['Électronique', [
                ['Marque', 'text', null, null, false, false],
                ['Modèle', 'text', null, null, false, false],
                ['Couleur', 'select', $colors, null, false, true],
                ['Stockage', 'select', ['16 Go', '32 Go', '64 Go', '128 Go', '256 Go', '512 Go', '1 To'], null, false, true],
                ['Mémoire vive', 'text', null, null, false, false],
                ['État', 'select', ['Neuf', 'Reconditionné', 'Occasion'], null, true, false],
                ['Garantie', 'number', null, 'mois', false, false],
            ]],
            'alimentation' => ['Alimentation', [
                ['Poids', 'select', ['250 g', '500 g', '1 kg', '5 kg', '10 kg', '25 kg', '50 kg'], null, false, true],
                ['Origine', 'text', null, null, false, false],
                ['Date limite', 'text', null, null, false, false],
            ]],
            'boissons' => ['Boissons', [
                ['Contenance', 'select', ['33 cl', '50 cl', '1 L', '1,5 L', '5 L'], null, false, true],
                ['Conditionnement', 'select', ['À l’unité', 'Pack de 6', 'Casier de 12', 'Casier de 24'], null, false, true],
            ]],
            'beaute' => ['Beauté', [
                ['Contenance', 'text', null, null, false, true],
                ['Type de peau / cheveux', 'text', null, null, false, false],
                ['Marque', 'text', null, null, false, false],
            ]],
            'maison' => ['Maison', [
                ['Couleur', 'select', $colors, null, false, true],
                ['Dimensions', 'text', null, null, false, false],
                ['Matière', 'text', null, null, false, false],
            ]],
        ];

        foreach ($presets as $slug => [$name, $fields]) {
            $category = Category::firstOrCreate(['slug' => $slug], ['name' => $name, 'is_active' => true, 'position' => 0]);

            foreach ($fields as $position => [$label, $type, $options, $unit, $required, $variant]) {
                $key = Str::slug($label, '_');
                $category->attributeDefinitions()->firstOrCreate(['key' => $key], [
                    'name' => $label, 'type' => $type, 'options' => $options, 'unit' => $unit,
                    'is_required' => $required, 'is_variant' => $variant, 'position' => $position,
                ]);
            }
        }
    }
}
