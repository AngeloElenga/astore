<?php

namespace App\Support;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Log;

/** Journal d'audit : jamais bloquant (une erreur d'écriture ne doit pas empêcher l'action). */
class Audit
{
    /** Champs jamais enregistrés */
    private const SECRET = ['password', 'password_confirmation', 'current_password', 'code', 'token', 'secret', 'two_factor_secret', 'recovery_codes', 'private_key', 'api_key'];

    /** Libellés lisibles des actions (méthode + adresse) */
    private const LABELS = [
        'PUT admin/settings'                              => 'Paramètres modifiés',
        'PATCH admin/users/{user}'                        => 'Compte modifié (validation / suspension)',
        'POST admin/orders/{order}/cancel'                => 'Commande annulée',
        'POST admin/orders/{order}/unassign-driver'       => 'Livreur retiré d’une course',
        'POST admin/orders/{order}/return-received'       => 'Retour de colis confirmé',
        'POST admin/orders/{order}/declare-lost'          => 'Colis déclaré perdu',
        'POST vendor/orders/{order}/return-received'      => 'Retour de colis reçu',
        'POST admin/exchange-rates'                       => 'Taux de change saisi',
        'POST admin/exchange-rates/refresh'               => 'Taux du marché appliqué',
        'POST admin/payouts/{payout}/retry'               => 'Retrait relancé',
        'POST admin/payments/{payment}/refund'            => 'Paiement remboursé',
        'POST admin/drivers/{user}/cash-remittances'      => 'Reversement d’espèces enregistré',
        'POST admin/drivers/{user}/deposit'               => 'Caution reçue',
        'POST admin/drivers/{user}/deposit/deduct'        => 'Retenue sur caution',
        'POST admin/drivers/{user}/deposit/return'        => 'Caution rendue',
        'POST admin/adjustments'                          => 'Ajustement de portefeuille',
        'POST admin/orders/{order}/refund-after-delivery' => 'Remboursement après livraison',
        'PATCH admin/ratings/{rating}'                    => 'Avis masqué / rétabli',
        'PATCH admin/product-reviews/{review}'            => 'Avis produit modéré',
        'POST admin/categories'                           => 'Catégorie créée',
        'PATCH admin/categories/{category}'               => 'Catégorie modifiée',
        'DELETE admin/categories/{category}'              => 'Catégorie supprimée',
        'POST admin/categories/{category}/attributes'     => 'Caractéristique ajoutée',
        'PATCH admin/category-attributes/{attribute}'     => 'Caractéristique modifiée',
        'DELETE admin/category-attributes/{attribute}'    => 'Caractéristique supprimée',
        'POST admin/products/{product}/block'             => 'Produit bloqué',
        'POST admin/products/{product}/unblock'           => 'Produit débloqué',
        'POST admin/products/{product}/ai-clear'          => 'Signalement IA levé',
        'DELETE admin/products/{product}'                 => 'Produit supprimé',
        'POST admin/legal'                                => 'Document légal publié',
        'PATCH admin/contact-messages/{message}'          => 'Message de contact traité',
        'POST admin/claims/{claim}/resolve'               => 'Réclamation tranchée',
        'POST admin/promo-codes'                          => 'Code promo créé',
        'PATCH admin/promo-codes/{promoCode}'             => 'Code promo modifié',
        'DELETE admin/promo-codes/{promoCode}'            => 'Code promo supprimé',
        'POST admin/team'                                 => 'Membre ajouté à l’équipe admin',
        'PATCH admin/team/{user}'                         => 'Droits d’un admin modifiés',
        'DELETE admin/team/{user}'                        => 'Membre retiré de l’équipe admin',
        // Boutique (vendeur ou employé)
        'POST vendor/products'                            => 'Produit créé',
        'PUT vendor/products/{product}'                   => 'Produit modifié',
        'DELETE vendor/products/{product}'                => 'Produit supprimé',
        'POST vendor/products/{product}/images'           => 'Photos ajoutées',
        'DELETE vendor/products/{product}/images/{image}' => 'Photo supprimée',
        'POST vendor/orders/{order}/accept'               => 'Commande acceptée',
        'POST vendor/orders/{order}/prepare'              => 'Commande mise en préparation',
        'POST vendor/orders/{order}/ready'                => 'Commande prête',
        'POST vendor/orders/{order}/cancel'               => 'Commande refusée',
        'PUT vendor/profile'                              => 'Boutique modifiée',
        'POST vendor/profile/logo'                        => 'Logo changé',
        'POST vendor/profile/banners'                     => 'Bannières ajoutées',
        'DELETE vendor/profile/banners/{index}'           => 'Bannière supprimée',
        'POST vendor/payouts'                             => 'Retrait demandé',
        'POST vendor/claims/{claim}/respond'              => 'Réponse à une réclamation',
        'POST vendor/promo-codes'                         => 'Code promo créé',
        'PATCH vendor/promo-codes/{promoCode}'            => 'Code promo modifié',
        'DELETE vendor/promo-codes/{promoCode}'           => 'Code promo supprimé',
        'POST vendor/staff'                               => 'Employé ajouté',
        'PATCH vendor/staff/{staff}'                      => 'Employé modifié',
        'DELETE vendor/staff/{staff}'                     => 'Employé retiré',
        'POST vendor/reviews/{review}/reply'              => 'Réponse à un avis',
        'POST vendor/offers/{offer}/respond'              => 'Réponse à une offre de prix',
        'POST vendor/products/import'                     => 'Import de produits (Excel)',
    ];

    public static function fromRequest(Request $request, string $area): void
    {
        try {
            $route  = $request->route();
            $action = $request->method() . ' ' . ltrim(preg_replace('#^api/#', '', (string) $route?->uri()), '/');

            // Sujet : le premier modèle de l'adresse (la commande, le produit, le compte…)
            $subject = collect($route?->parameters() ?? [])->first(fn ($p) => $p instanceof Model);

            $payload = Arr::except($request->except(self::SECRET), ['_token']);
            array_walk_recursive($payload, function (&$v) {
                if ($v instanceof \Illuminate\Http\UploadedFile) {
                    $v = '[fichier]';
                } elseif (is_string($v) && mb_strlen($v) > 300) {
                    $v = mb_substr($v, 0, 300) . '…';
                }
            });

            AuditLog::create([
                // Employé d'une boutique : c'est lui l'auteur, la boutique est notée à part
                'user_id'      => $request->attributes->get('staff_actor')?->id ?? $request->user()?->id,
                'vendor_id'    => $area === 'vendor' ? $request->user()?->id : null,
                'area'         => $area,
                'action'       => mb_substr($action, 0, 160),
                'label'        => $request->attributes->get('audit_label') ?? self::LABELS[$action] ?? $action,
                'subject_type' => $subject ? class_basename($subject) : null,
                'subject_id'   => $subject?->getKey(),
                'payload'      => $payload ?: null,
                'changes'      => $request->attributes->get('audit_changes'),
                'ip'           => $request->ip(),
                'user_agent'   => mb_substr((string) $request->userAgent(), 0, 200),
            ]);
        } catch (\Throwable $e) {
            Log::warning('Journal d’audit non écrit', ['error' => $e->getMessage()]);
        }
    }

    /** Différence entre deux tableaux (avant / après), pour les paramètres. */
    public static function diff(array $before, array $after, string $prefix = ''): array
    {
        $out = [];
        foreach (array_unique([...array_keys($before), ...array_keys($after)]) as $key) {
            $path = $prefix === '' ? (string) $key : "{$prefix}.{$key}";
            $a = $before[$key] ?? null;
            $b = $after[$key] ?? null;
            if (is_array($a) || is_array($b)) {
                $out += self::diff((array) $a, (array) $b, $path);
            } elseif ($a != $b) {
                $out[$path] = ['before' => $a, 'after' => $b];
            }
        }

        return $out;
    }
}
