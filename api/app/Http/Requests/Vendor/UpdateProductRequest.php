<?php

namespace App\Http\Requests\Vendor;

use App\Enums\Currency;
use App\Enums\ProductUnit;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('product'));
    }

    public function rules(): array
    {
        return [
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'string', 'max:5000'],
            'search_keywords' => ['sometimes', 'nullable', 'string', 'max:300'],   // mots-clés de recherche (proposés par l'IA)
            'price' => ['sometimes', 'numeric', 'min:0.01', 'max:9999999999'],
            'currency' => ['sometimes', Rule::enum(Currency::class)],
            'stock' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            // Unité de vente : pièce, kg, botte, caisse… (le prix s'applique à une unité)
            'unit' => ['sometimes', Rule::enum(ProductUnit::class)],
            // Produits frais : date de récolte et mois de saison (vide = toute l'année)
            'harvested_at' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'season_months' => ['sometimes', 'nullable', 'array', 'max:12'],
            'season_months.*' => ['integer', 'between:1,12', 'distinct'],
            // Vente en gros : quantité minimale par commande, prix de gros à partir d'une quantité
            'min_order_qty' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1000'],
            'bulk_min_qty' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:1000', 'required_with:bulk_price'],
            'bulk_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01', 'required_with:bulk_min_qty'],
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
            'group_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01', 'required_with:group_size'],
            'group_size' => ['sometimes', 'nullable', 'integer', 'min:2', 'max:50', 'required_with:group_price'],
            'group_hours' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:168'],
            // Promotion : vider sale_price arrête la promotion
            'sale_price' => ['sometimes', 'nullable', 'numeric', 'min:0.01'],
            'sale_starts_at' => ['sometimes', 'nullable', 'date'],
            'sale_ends_at' => ['sometimes', 'nullable', 'date', 'after_or_equal:sale_starts_at'],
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

    /** Le prix promo doit rester sous le prix normal (celui envoyé, ou celui déjà enregistré). */
    public function after(): array
    {
        return [function ($validator) {
            $group = $this->input('group_price');
            if ($group !== null && $group !== '' && (float) $group >= (float) $this->input('price', $this->route('product')?->price)) {
                $validator->errors()->add('group_price', 'Le prix de groupe doit être inférieur au prix normal.');
            }

            $bulk = $this->input('bulk_price');
            if ($bulk !== null && $bulk !== '' && (float) $bulk >= (float) $this->input('price', $this->route('product')?->price)) {
                $validator->errors()->add('bulk_price', 'Le prix de gros doit être inférieur au prix normal.');
            }

            $sale = $this->input('sale_price');
            if ($sale === null || $sale === '') {
                return;
            }
            $product = $this->route('product');
            $price = $this->input('price', $product?->price);
            if ((float) $sale >= (float) $price) {
                $validator->errors()->add('sale_price', 'Le prix promo doit être inférieur au prix normal.');
            }
        }];
    }
}
