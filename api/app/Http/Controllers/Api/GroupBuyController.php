<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\GroupBuy;
use Illuminate\Http\Request;

class GroupBuyController extends Controller
{
    private const RELATIONS = ['product.vendor.vendorProfile:id,user_id,business_name', 'variant', 'leader:id,name'];

    /** Page du lien partagé : produit, prix de groupe, participants, temps restant. */
    public function show(Request $request, string $code)
    {
        $group = GroupBuy::with(self::RELATIONS)->where('code', strtoupper($code))->firstOrFail();

        return response()->json(['data' => $group->toApi($request->user('sanctum'))]);
    }

    /** Les groupes du client (ouverts par lui ou rejoints). */
    public function mine(Request $request)
    {
        $user = $request->user();
        $groups = GroupBuy::with(self::RELATIONS)
            ->whereHas('orders', fn ($q) => $q->where('client_id', $user->id)->where('status', '!=', OrderStatus::Annulee->value))
            ->orWhere('leader_id', $user->id)
            ->latest('id')
            ->limit(50)
            ->get();

        return response()->json(['data' => $groups->map(fn (GroupBuy $g) => $g->toApi($user))->values()->all()]);
    }

    /** Côté boutique : les groupes en cours et terminés sur ses produits. */
    public function vendorIndex(Request $request)
    {
        $vendorId = $request->user()->id;   // employé : la boutique (voir ResolveVendorStaff)

        $groups = GroupBuy::with(self::RELATIONS)
            ->where('vendor_id', $vendorId)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest('id')
            ->paginate(20);

        return response()->json([
            'data' => $groups->getCollection()->map(fn (GroupBuy $g) => $g->toApi())->values()->all(),
            'meta' => ['current_page' => $groups->currentPage(), 'last_page' => $groups->lastPage(), 'total' => $groups->total()],
        ]);
    }
}
