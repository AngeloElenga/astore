<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;

class CategoryController extends Controller
{
    public function index()
    {
        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->purchasable()])
            ->orderBy('position')
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }

    public function show(Category $category)
    {
        abort_unless($category->is_active, 404);

        $category->loadCount(['products' => fn ($q) => $q->purchasable()]);

        return new CategoryResource($category);
    }
}
