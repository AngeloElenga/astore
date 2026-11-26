<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use App\Services\WishlistService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Listes d'envies : l'organisateur les gère, les invités les consultent par le lien partagé. */
class WishlistController extends Controller
{
    public function __construct(private WishlistService $wishlists) {}

    /** Page du lien partagé (visible sans compte). */
    public function show(Request $request, string $code)
    {
        $list = Wishlist::where('code', strtoupper($code))->firstOrFail();

        return response()->json(['data' => $this->wishlists->toApi($list, $request->user('sanctum'))]);
    }

    public function mine(Request $request)
    {
        $lists = Wishlist::where('user_id', $request->user()->id)->latest('id')->get();

        return response()->json(['data' => $lists->map(fn (Wishlist $l) => $this->wishlists->toApi($l, $request->user()))->values()]);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        abort_if(Wishlist::where('user_id', $request->user()->id)->count() >= 20, 422, 'Vous avez déjà 20 listes : supprimez-en une.');

        $list = Wishlist::create($data + ['user_id' => $request->user()->id, 'code' => $this->wishlists->newCode()]);

        return response()->json(['data' => $this->wishlists->toApi($list, $request->user())], 201);
    }

    public function update(Request $request, Wishlist $wishlist)
    {
        $this->own($request, $wishlist);
        $wishlist->update($this->validated($request, partial: true));

        return response()->json(['data' => $this->wishlists->toApi($wishlist->fresh(), $request->user())]);
    }

    public function destroy(Request $request, Wishlist $wishlist)
    {
        $this->own($request, $wishlist);
        $wishlist->delete();

        return response()->noContent();
    }

    public function addItem(Request $request, Wishlist $wishlist)
    {
        $this->own($request, $wishlist);
        $data = $request->validate([
            'product_id' => ['required', 'integer'],
            'variant_id' => ['nullable', 'integer'],
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);
        $product = Product::purchasable()->with('variants')->findOrFail($data['product_id']);
        $variant = isset($data['variant_id']) ? $product->variants->firstWhere('id', (int) $data['variant_id']) : null;
        abort_if($product->variants->where('is_active', true)->isNotEmpty() && ! $variant, 422, 'Choisissez d’abord l’option (taille, couleur…).');
        abort_if($wishlist->items()->count() >= WishlistService::MAX_ITEMS, 422, 'Cette liste a déjà '.WishlistService::MAX_ITEMS.' articles.');

        $item = WishlistItem::firstOrNew(['wishlist_id' => $wishlist->id, 'product_id' => $product->id, 'variant_id' => $variant?->id]);
        $item->fill([
            'quantity' => (int) ($data['quantity'] ?? max(1, (int) $item->quantity)),
            'note' => $data['note'] ?? $item->note,
            'position' => $item->exists ? $item->position : (int) $wishlist->items()->max('position') + 1,
        ])->save();

        return response()->json(['data' => $this->wishlists->toApi($wishlist->fresh(), $request->user())], 201);
    }

    public function updateItem(Request $request, Wishlist $wishlist, WishlistItem $item)
    {
        $this->own($request, $wishlist);
        abort_unless((int) $item->wishlist_id === (int) $wishlist->id, 404);
        $data = $request->validate(['quantity' => ['sometimes', 'integer', 'min:1', 'max:50'], 'note' => ['nullable', 'string', 'max:200']]);
        if (isset($data['quantity'])) {
            abort_if($data['quantity'] < $item->taken(), 422, 'Des proches ont déjà offert '.$item->taken().' exemplaire(s) de cet article.');
        }
        $item->update($data);

        return response()->json(['data' => $this->wishlists->toApi($wishlist->fresh(), $request->user())]);
    }

    public function removeItem(Request $request, Wishlist $wishlist, WishlistItem $item)
    {
        $this->own($request, $wishlist);
        abort_unless((int) $item->wishlist_id === (int) $wishlist->id, 404);
        abort_if($item->taken() > 0, 422, 'Cet article a déjà été offert : il reste dans la liste.');
        $item->delete();

        return response()->json(['data' => $this->wishlists->toApi($wishlist->fresh(), $request->user())]);
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $s = $partial ? 'sometimes' : 'required';
        $user = $request->user();
        $data = $request->validate([
            'title' => [$s, 'string', 'min:3', 'max:120'],
            'occasion' => [$s, Rule::in(array_keys(Wishlist::OCCASIONS))],
            'event_date' => ['sometimes', 'nullable', 'date'],
            'message' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'delivery_mode' => [$s, Rule::in(['owner', 'buyer'])],
            'address_id' => ['sometimes', 'nullable', 'integer', Rule::exists('addresses', 'id')->where('user_id', $user->id)],
            'is_open' => ['sometimes', 'boolean'],
        ]);
        if (($data['delivery_mode'] ?? null) === 'owner' && empty($data['address_id']) && ! $partial) {
            abort(422, 'Choisissez l’adresse où recevoir les cadeaux.');
        }

        return $data;
    }

    private function own(Request $request, Wishlist $wishlist): void
    {
        abort_unless((int) $wishlist->user_id === (int) $request->user()->id, 404);
    }
}
