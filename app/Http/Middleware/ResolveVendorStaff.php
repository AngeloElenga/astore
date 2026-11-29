<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\VendorStaff;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Espace vendeur : un employé travaille « au nom » de la boutique.
 * Le vendeur reste l'utilisateur vu par le reste du code (droits, données), l'employé est gardé
 * comme auteur réel des actions (journal, historique des commandes).
 */
class ResolveVendorStaff
{
    /** Espace de chaque adresse /vendor/... (owner : réservé au propriétaire) */
    private const AREAS = [
        'products' => 'catalog',
        'ai' => 'catalog',
        'promo-codes' => 'catalog',
        'orders' => 'orders',
        'profile' => 'shop',
        'stats' => 'shop',
        'reports' => 'shop',
        'claims' => 'shop',
        'reviews' => 'shop',
        'offers' => 'orders',   // gérant et préparateur répondent aux offres de prix
        'group-buys' => 'orders',   // achats groupés en cours sur les produits de la boutique
        'wallet' => 'owner',
        'payouts' => 'owner',
        'staff' => 'owner',
        'counts' => 'any',   // pastilles du menu : chaque employé ne reçoit que celles de son rôle
    ];

    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if (! $user || $user->role === UserRole::Vendeur) {
            return $next($request);   // le propriétaire (ou personne : le contrôle de rôle répondra)
        }

        $staff = VendorStaff::activeFor($user);
        if (! $staff || ! $user->is_active) {
            return $next($request);   // pas employé : « Accès interdit » par le contrôle de rôle
        }

        $segment = explode('/', trim(preg_replace('#^api/vendor/?#', '', $request->path()), '/'))[0] ?? '';
        $area = self::AREAS[$segment] ?? 'owner';

        if ($area === 'owner' || ($area !== 'any' && ! $staff->can($area))) {
            return response()->json([
                'code' => 'staff_forbidden',
                'message' => 'Votre rôle dans la boutique ne permet pas cette action.',
            ], 403);
        }

        // La suite voit le vendeur ; l'employé reste l'auteur réel
        $owner = $staff->vendor;
        $request->attributes->set('staff_actor', $user);
        $request->attributes->set('staff', $staff);
        Auth::guard('sanctum')->setUser($owner);
        Auth::setUser($owner);
        $request->setUserResolver(fn () => $owner);

        return $next($request);
    }
}
