<?php

namespace App\Services\Ai;

use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use App\Services\Notifier;
use App\Services\PlatformSettings;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Relit chaque nouveau produit (texte + première photo) et signale à l'équipe ce qui semble interdit
 * ou trompeur. L'IA ne bloque jamais seule, sauf si l'admin a activé le masquage automatique des cas évidents.
 */
class ProductModerator
{
    public const CATEGORIES = [
        'weapon'      => 'Armes, munitions, explosifs',
        'drugs'       => 'Drogues ou stupéfiants',
        'medicine'    => 'Médicaments sur ordonnance',
        'adult'       => 'Contenu pour adultes',
        'counterfeit' => 'Contrefaçon probable',
        'wildlife'    => 'Espèces protégées (ivoire, animaux sauvages…)',
        'scam'        => 'Arnaque ou annonce trompeuse',
        'contact'     => 'Coordonnées pour vendre hors de la plateforme',
        'other'       => 'Autre problème',
    ];

    public function __construct(private AiClient $ai, private PlatformSettings $settings, private Notifier $notifier) {}

    /** Relecture juste après la réponse au vendeur (il n'attend pas l'IA), si l'interrupteur est allumé. */
    public static function queue(Product $product): void
    {
        $settings = app(PlatformSettings::class)->all();
        if (! ($settings['features']['ai_moderation'] ?? false)) {
            return;
        }

        $id = $product->id;
        dispatch(function () use ($id) {
            if ($product = Product::find($id)) {
                app(self::class)->review($product);
            }
        })->afterResponse();
    }

    public function review(Product $product): void
    {
        $product->loadMissing(['images', 'category']);

        $image = null;
        $first = $product->images->sortBy('position')->first();
        if ($first && Storage::disk('public')->exists($first->thumb_path ?? $first->path)) {
            $path  = $first->thumb_path ?? $first->path;
            $image = ['mime' => Storage::disk('public')->mimeType($path) ?: 'image/jpeg', 'data' => Storage::disk('public')->get($path)];
        }

        $system = "Tu es modérateur d'une place de marché à Kinshasa (RDC). Tu repères les produits interdits ou trompeurs. "
            . "Sois juste : un produit ordinaire (nourriture, vêtements, téléphones, cosmétiques en vente libre, paracétamol…) est acceptable. "
            . 'Ne signale que ce qui pose un vrai problème.';

        $prompt = "Produit :\nNom : {$product->name}\nCatégorie : " . ($product->category?->name ?? '?') . "\nDescription : {$product->description}\n"
            . "Prix : {$product->price} {$product->currency->value}\n"
            . ($image ? "La première photo est jointe.\n" : '')
            . "\nCatégories de problème : " . implode(', ', array_keys(self::CATEGORIES)) . "\n"
            . 'Réponds en JSON : {"verdict": "ok" | "review" | "reject", "category": "une des catégories ou null", '
            . '"confidence": nombre de 0 à 1, "reason": "explication courte en français pour l\'équipe"}';

        try {
            $data = $this->ai->json($system, $prompt, $image ? [$image] : [], 400);
        } catch (AiException $e) {
            Log::info('Modération IA non faite', ['product' => $product->id, 'error' => $e->getMessage()]);
            return;
        }

        $verdict    = in_array($data['verdict'] ?? null, ['ok', 'review', 'reject'], true) ? $data['verdict'] : 'ok';
        $category   = array_key_exists($data['category'] ?? '', self::CATEGORIES) ? $data['category'] : 'other';
        $confidence = max(0, min(1, (float) ($data['confidence'] ?? 0)));
        $reason     = mb_substr(trim((string) ($data['reason'] ?? '')), 0, 300);

        $product->forceFill([
            'ai_checked_at' => now(),
            'ai_flag'       => $verdict === 'ok' ? null : $category,
            'ai_reason'     => $verdict === 'ok' ? null : ($reason ?: self::CATEGORIES[$category]),
            'ai_confidence' => $verdict === 'ok' ? null : $confidence,
        ])->save();

        if ($verdict === 'ok') {
            return;
        }

        // Cas évident et masquage automatique activé : retiré du catalogue en attendant l'équipe
        $autoHide = (bool) ($this->settings->all()['ai']['moderation_auto_hide'] ?? false);
        if ($verdict === 'reject' && $confidence >= 0.85 && $autoHide && $product->blocked_at === null) {
            $product->forceFill(['blocked_at' => now(), 'blocked_reason' => 'En attente de vérification : ' . self::CATEGORIES[$category]])->save();
            $this->notifier->productModerated($product, true, 'En attente de vérification par notre équipe.');
        }

        foreach (User::adminsWho('catalog.manage') as $admin) {
            $this->notifier->notify($admin, 'product.ai_flag', 'Produit à vérifier : ' . self::CATEGORIES[$category],
                "« {$product->name} » : {$product->ai_reason}", ['productId' => $product->id]);
        }
    }
}
