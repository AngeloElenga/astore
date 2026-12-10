<?php

namespace App\Http\Requests\Vendor;

use App\Enums\Currency;
use App\Enums\ProductUnit;
use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Product::class);
    }

    public function rules(): array
    {
        return [
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'search_keywords' => ['sometimes', 'nullable', 'string', 'max:300'],   // mots-clés de recherche (proposés par l'IA)
            'price' => ['required', 'numeric', 'min:0.01', 'max:9999999999'],
            'currency' => ['required', Rule::enum(Currency::class)],
            'stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            // Unité de vente : pièce, kg, botte, caisse… (le prix s'applique à une unité)
            'unit' => ['sometimes', Rule::enum(ProductUnit::class)],
            // Produits frais : date de récolte et mois de saison (vide = toute l'année)
            'harvested_at' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'season_months' => ['sometimes', 'nullable', 'array', 'max:12'],
            'season_months.*' => ['integer', 'between:1,12', 'distinct'],
            // Vente en gros : quantité minimale par commande, prix de gros à partir d'une quantité
            'min_order_qty' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1000'],
            'bulk_min_qty' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:1000', 'required_with:bulk_price'],
            'bulk_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01', 'lt:price', 'required_with:bulk_min_qty'],
            'is_active' => ['sometimes', 'boolean'],
            'negotiable' => ['sometimes', 'boolean'],
            // Objets lourds et réservation avec acompte (véhicules…)
            'size_class' => ['sometimes', \Illuminate\Validation\Rule::in(['standard', 'bulky', 'xl'])],
            'deposit_percent' => ['sometimes', 'nullable', 'integer',
                'min:'.(int) app(\App\Services\PlatformSettings::class)->all()['deposit']['min_percent'],
                'max:'.(int) app(\App\Services\PlatformSettings::class)->all()['deposit']['max_percent']],
            'low_stock_alert' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:10000'],
            'auto_accept_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01'],
            // Achat groupé : prix de groupe (plus bas que le prix normal), nombre de participants, durée
            'group_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01', 'lt:price', 'required_with:group_size'],
            'group_size' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:50', 'required_with:group_price'],
            'group_hours' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:168'],
            // Promotion (facultative) : prix promo inférieur au prix normal, sur une période
            'sale_price' => ['nullable', 'numeric', 'min:0.01', 'lt:price'],
            'sale_starts_at' => ['nullable', 'date'],
            'sale_ends_at' => ['nullable', 'date', 'after:now', 'after_or_equal:sale_starts_at'],
            // Caractéristiques et variantes (contrôlées selon la catégorie par ProductDetailsService)
            'specs' => ['sometimes', 'nullable', 'array'],
            'variants' => ['sometimes', 'nullable', 'array', 'max:100'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.options' => ['required', 'array'],
            'variants.*.sku' => ['nullable', 'string', 'max:60'],
            'variants.*.price' => ['nullable', 'numeric', 'min:0.01'],
            'variants.*.stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            'variants.*.is_active' => ['sometimes', 'boolean'],
        ];
    }
}
