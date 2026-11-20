<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\CategoryAttribute;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** L'admin définit les caractéristiques de chaque catégorie (taille, couleur, kilométrage…). */
class CategoryAttributeController extends Controller
{
    /** Public : les caractéristiques d'une catégorie, pour le formulaire du vendeur et les filtres. */
    public function index(Category $category)
    {
        return response()->json($category->attributeDefinitions->map->toApi()->values());
    }

    public function store(Request $request, Category $category)
    {
        $data = $this->validated($request);
        $data['key'] = $this->uniqueKey($category, $data['name']);
        $data['position'] ??= (int) $category->attributeDefinitions()->max('position') + 1;

        return response()->json($category->attributeDefinitions()->create($data)->toApi(), 201);
    }

    /** La clé ne change jamais : les produits existants gardent leurs valeurs. */
    public function update(Request $request, CategoryAttribute $attribute)
    {
        $attribute->update($this->validated($request, $attribute));

        return response()->json($attribute->toApi());
    }

    public function destroy(CategoryAttribute $attribute)
    {
        abort_if(
            $attribute->is_variant && \App\Models\ProductVariant::whereHas('product', fn ($q) => $q->where('category_id', $attribute->category_id))->exists(),
            409,
            'Des produits ont des variantes avec cette option : retirez-les d’abord.'
        );

        $attribute->delete();

        return response()->noContent();
    }

    private function validated(Request $request, ?CategoryAttribute $current = null): array
    {
        $data = $request->validate([
            'name'        => [$current ? 'sometimes' : 'required', 'string', 'max:60'],
            'type'        => [$current ? 'sometimes' : 'required', Rule::in(CategoryAttribute::TYPES)],
            'options'     => ['nullable', 'array', 'max:60'],
            'options.*'   => ['string', 'max:40'],
            'unit'        => ['nullable', 'string', 'max:15'],
            'is_required' => ['sometimes', 'boolean'],
            'is_variant'  => ['sometimes', 'boolean'],
            'position'    => ['sometimes', 'integer', 'min:0', 'max:1000'],
        ]);

        if (isset($data['options'])) {
            $data['options'] = array_values(array_unique(array_filter(array_map('trim', $data['options']), fn ($v) => $v !== '')));
        }

        $type = $data['type'] ?? $current?->type;
        if ($type === 'select' && empty($data['options'] ?? $current?->options)) {
            abort(422, 'Une liste de choix doit avoir au moins une valeur.');
        }

        return $data;
    }

    private function uniqueKey(Category $category, string $name): string
    {
        $base = Str::slug($name, '_') ?: 'champ';
        $key  = $base;
        $i    = 2;
        while ($category->attributeDefinitions()->where('key', $key)->exists()) {
            $key = $base . '_' . $i++;
        }

        return $key;
    }
}
