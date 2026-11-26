<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\UserEvent;
use App\Services\EventRecorder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PersonalizationController extends Controller
{
    public function categories(Request $request)
    {
        return response()->json(['categoryIds' => $request->user()->preferredCategories()->pluck('categories.id')]);
    }

    public function updateCategories(Request $request)
    {
        $data = $request->validate([
            'category_ids' => ['required', 'array', 'min:3', 'max:8'],
            'category_ids.*' => ['integer', 'distinct', Rule::exists('categories', 'id')->where('is_active', true)],
        ], [
            'category_ids.min' => 'Choisissez au moins 3 catégories.',
            'category_ids.max' => 'Choisissez au maximum 8 catégories.',
        ]);

        $request->user()->preferredCategories()->sync($data['category_ids']);

        return response()->json(['categoryIds' => $data['category_ids']]);
    }

    /** Devise d'affichage des prix (null : la devise de chaque boutique). */
    public function updateCurrency(Request $request)
    {
        $data = $request->validate(['currency' => ['nullable', Rule::enum(Currency::class)]]);

        $request->user()->forceFill(['display_currency' => $data['currency'] ?? null])->save();

        return response()->json(['displayCurrency' => $data['currency'] ?? null]);
    }

    /** Événements envoyés par le frontend (l'ajout au panier, qui ne passe pas par le serveur). */
    public function event(Request $request, EventRecorder $events)
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['cart_add'])],
            'product_id' => ['required', 'integer'],
        ]);

        $product = Product::purchasable()->whereKey($data['product_id'])->first();

        abort_unless($product, 422, 'Produit introuvable.');

        $events->record($request->user(), $data['type'], $product);

        return response()->noContent();
    }

    public function clearHistory(Request $request)
    {
        UserEvent::where('user_id', $request->user()->id)->delete();

        return response()->noContent();
    }
}
