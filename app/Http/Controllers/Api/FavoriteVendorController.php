<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\VendorCard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Boutiques favorites d'un client.
 *
 * Même fonctionnement que les favoris produits (FavoriteController) :
 * une liste paginée, les identifiants seuls pour colorer les cœurs,
 * et un ajout ou un retrait par boutique.
 */
class FavoriteVendorController extends Controller
{
    private const MAX = 200;

    /** Les boutiques suivies encore ouvertes, les plus récentes d'abord. */
    public function index(Request $request)
    {
        $page = $request->user()->favoriteVendors()
            ->where('users.is_active', true)
            ->whereHas('vendorProfile', fn ($q) => $q->where('is_validated', true))
            ->with('vendorProfile')
            ->withCount(['products as products_count' => fn ($q) => $q->purchasable()])
            ->orderByPivot('created_at', 'desc')
            ->orderByDesc('users.id')
            ->paginate(24);

        return response()->json([
            'data' => $page->getCollection()->map(fn (User $vendor) => VendorCard::make($vendor))->values(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    /** Les identifiants seuls : pour colorer les cœurs dans tout l'annuaire. */
    public function ids(Request $request)
    {
        return response()->json([
            'ids' => DB::table('favorite_vendors')
                ->where('user_id', $request->user()->id)
                ->pluck('vendor_id'),
        ]);
    }

    public function store(Request $request, User $vendor)
    {
        // Les routes sont réservées aux clients (groupe `role:client`) :
        // un vendeur reçoit 403 avant d'arriver ici, et ne peut donc pas
        // suivre sa propre boutique.
        abort_unless($this->isOpenShop($vendor), 404);

        $favorites = DB::table('favorite_vendors')->where('user_id', $request->user()->id);
        $already = (clone $favorites)->where('vendor_id', $vendor->id)->exists();

        abort_if(
            ! $already && $favorites->count() >= self::MAX,
            422,
            'Vous avez atteint le maximum de '.self::MAX.' boutiques favorites.'
        );

        $request->user()->favoriteVendors()->syncWithoutDetaching([$vendor->id]);

        return response()->noContent();
    }

    /**
     * Par identifiant, pour pouvoir retirer aussi une boutique qui a fermé
     * et qui n'apparaît donc plus dans la liste.
     */
    public function destroy(Request $request, int $vendorId)
    {
        DB::table('favorite_vendors')
            ->where('user_id', $request->user()->id)
            ->where('vendor_id', $vendorId)
            ->delete();

        return response()->noContent();
    }

    /** Une boutique visible du public : vendeur actif, profil validé. */
    private function isOpenShop(User $vendor): bool
    {
        return $vendor->role === UserRole::Vendeur
            && $vendor->is_active
            && (bool) $vendor->vendorProfile?->is_validated;
    }
}
