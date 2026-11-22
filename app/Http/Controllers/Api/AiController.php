<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiException;
use App\Services\Ai\ProductAssistant;
use App\Services\PlatformSettings;
use Illuminate\Http\Request;

class AiController extends Controller
{
    /** Vendeur : brouillon de fiche produit à partir d'un nom, de notes et/ou d'une photo. */
    public function productDraft(Request $request, ProductAssistant $assistant)
    {
        $data = $request->validate([
            'name'        => ['nullable', 'string', 'max:255'],
            'notes'       => ['nullable', 'string', 'max:1000'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'image'       => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        abort_if(blank($data['name'] ?? null) && blank($data['notes'] ?? null) && ! $request->hasFile('image'), 422,
            'Donnez au moins un nom, quelques mots ou une photo.');

        $image = $request->hasFile('image')
            ? ['mime' => $request->file('image')->getMimeType() ?: 'image/jpeg', 'data' => $request->file('image')->get()]
            : null;

        $categories = Category::where('is_active', true)->orderBy('name')->get(['id', 'name']);

        try {
            $draft = $assistant->draft($data['name'] ?? null, $data['category_id'] ?? null, $data['notes'] ?? null, $image, $categories->pluck('name')->all());
        } catch (AiException $e) {
            abort(503, $e->getMessage());
        }

        // La catégorie proposée, retrouvée par son nom
        $draft['categoryId'] = $data['category_id'] ?? $categories->first(fn ($c) => $draft['category'] && mb_strtolower($c->name) === mb_strtolower($draft['category']))?->id;
        unset($draft['category']);

        return response()->json($draft);
    }

    /** Admin : l'IA est-elle prête, et combien d'appels aujourd'hui ? */
    public function status(AiClient $ai, PlatformSettings $settings)
    {
        return response()->json([
            'configured' => $ai->available(),
            'provider'   => config('services.ai.provider'),
            'fallback'   => config('services.ai.fallback'),
            'usedToday'  => $ai->usedToday(),
            'dailyLimit' => (int) ($settings->all()['ai']['daily_limit'] ?? 500),
        ]);
    }
}
