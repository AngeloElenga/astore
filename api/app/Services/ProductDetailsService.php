<?php

namespace App\Services;

use App\Models\CategoryAttribute;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Caractéristiques et variantes d'un produit, contrôlées selon sa catégorie. */
class ProductDetailsService
{
    /** @return Collection<int, CategoryAttribute> */
    public function definitions(int $categoryId): Collection
    {
        return CategoryAttribute::where('category_id', $categoryId)->orderBy('position')->orderBy('id')->get();
    }

    /** Nettoie et contrôle les caractéristiques envoyées : seules les clés connues de la catégorie sont gardées. */
    public function cleanSpecs(int $categoryId, ?array $specs, bool $hasVariants): array
    {
        $specs = $specs ?? [];
        $clean = [];
        $errors = [];

        foreach ($this->definitions($categoryId) as $attr) {
            if ($attr->is_variant) {
                continue; // géré par les variantes
            }

            $value = $specs[$attr->key] ?? null;
            $value = is_string($value) ? trim($value) : $value;

            if ($value === null || $value === '') {
                if ($attr->is_required) {
                    $errors["specs.{$attr->key}"] = ["« {$attr->name} » est obligatoire."];
                }

                continue;
            }

            if ($attr->type === 'number' && ! is_numeric($value)) {
                $errors["specs.{$attr->key}"] = ["« {$attr->name} » doit être un nombre."];

                continue;
            }

            if ($attr->type === 'select' && ! in_array((string) $value, array_map('strval', $attr->options ?? []), true)) {
                $errors["specs.{$attr->key}"] = ["Valeur non prévue pour « {$attr->name} »."];

                continue;
            }

            $clean[$attr->key] = $attr->type === 'number' ? $value + 0 : mb_substr((string) $value, 0, 120);
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }

    /**
     * Remplace les variantes du produit par celles envoyées.
     * Une variante déjà commandée n'est jamais supprimée : elle est désactivée (l'historique la garde).
     *
     * @param  array<int, array{id?:int, options:array, sku?:string|null, price?:float|null, stock:int, is_active?:bool}>  $rows
     */
    public function syncVariants(Product $product, array $rows): void
    {
        $axes = $this->definitions($product->category_id)->where('is_variant', true)->keyBy('key');

        if ($rows && $axes->isEmpty()) {
            throw ValidationException::withMessages(['variants' => ["Cette catégorie n'a pas d'options de variantes (taille, couleur…)."]]);
        }

        $seen = [];
        $errors = [];

        foreach ($rows as $i => $row) {
            $options = [];
            foreach ($axes as $key => $axis) {
                $value = trim((string) ($row['options'][$key] ?? ''));
                if ($value === '') {
                    $errors["variants.{$i}.options.{$key}"] = ["Indiquez « {$axis->name} » pour chaque variante."];

                    continue;
                }
                if ($axis->type === 'select' && ! in_array($value, array_map('strval', $axis->options ?? []), true)) {
                    $errors["variants.{$i}.options.{$key}"] = ["Valeur non prévue pour « {$axis->name} »."];

                    continue;
                }
                $options[$key] = $value;
            }

            $signature = json_encode($options);
            if (isset($seen[$signature])) {
                $errors["variants.{$i}"] = ['Deux variantes ont les mêmes options.'];
            }
            $seen[$signature] = true;

            if (isset($row['price']) && $row['price'] !== null && (float) $row['price'] <= 0) {
                $errors["variants.{$i}.price"] = ['Le prix doit être positif.'];
            }
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        DB::transaction(function () use ($product, $rows, $axes) {
            $keep = [];

            foreach ($rows as $row) {
                $data = [
                    'options' => collect($axes->keys())->mapWithKeys(fn ($k) => [$k => trim((string) $row['options'][$k])])->all(),
                    'sku' => $row['sku'] ?? null,
                    'price' => isset($row['price']) && $row['price'] !== '' ? $row['price'] : null,
                    'stock' => (int) ($row['stock'] ?? 0),
                    'is_active' => (bool) ($row['is_active'] ?? true),
                ];

                $variant = ! empty($row['id']) ? $product->variants()->whereKey($row['id'])->first() : null;
                $variant ? $variant->update($data) : $variant = $product->variants()->create($data);
                $keep[] = $variant->id;
            }

            foreach ($product->variants()->whereNotIn('id', $keep)->get() as $old) {
                OrderItem::where('variant_id', $old->id)->exists()
                    ? $old->update(['is_active' => false, 'stock' => 0])
                    : $old->delete();
            }

            if ($rows) {
                $product->syncStockFromVariants();
            }
        });
    }
}
