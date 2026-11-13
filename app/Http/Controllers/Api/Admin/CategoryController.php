<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function index()
    {
        return CategoryResource::collection(
            Category::withCount('products')->orderBy('position')->orderBy('name')->get()
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());

        $data['slug']      = $this->slug($data['slug'] ?? $data['name']);
        $data['is_active'] = $data['is_active'] ?? true;
        $data['position']  = $data['position'] ?? 0;

        return (new CategoryResource(Category::create($data)))->response()->setStatusCode(201);
    }

    public function update(Request $request, Category $category)
    {
        $data = $request->validate($this->rules($category));

        if (isset($data['slug'])) {
            $data['slug'] = $this->slug($data['slug'], $category);
        }

        $category->update($data);

        return new CategoryResource($category);
    }

    public function destroy(Category $category)
    {
        // Même les produits supprimés gardent leur catégorie (historique des commandes)
        abort_if(
            Product::withTrashed()->where('category_id', $category->id)->exists(),
            409,
            'Cette catégorie contient des produits : désactivez-la plutôt.'
        );

        $category->delete();

        return response()->noContent();
    }

    private function rules(?Category $category = null): array
    {
        $presence = $category ? 'sometimes' : 'required';

        return [
            'name'        => [$presence, 'string', 'max:80', Rule::unique('categories', 'name')->ignore($category?->id)],
            'slug'        => ['sometimes', 'nullable', 'alpha_dash', 'max:80'],
            'icon'        => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_active'   => ['sometimes', 'boolean'],
            'position'    => ['sometimes', 'integer', 'min:0', 'max:1000'],
        ];
    }

    private function slug(string $value, ?Category $ignore = null): string
    {
        $slug = Str::slug($value);

        $taken = Category::where('slug', $slug)->when($ignore, fn ($q) => $q->where('id', '!=', $ignore->id))->exists();

        if ($slug === '' || $taken) {
            throw ValidationException::withMessages(['slug' => ['Ce lien de catégorie est déjà utilisé ou invalide.']]);
        }

        return $slug;
    }
}