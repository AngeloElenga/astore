<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PriceOffer;
use App\Models\Product;
use App\Services\PriceOfferService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Négociation du prix, côté client et côté boutique. */
class PriceOfferController extends Controller
{
    public function __construct(private PriceOfferService $offers) {}

    // ---------------------------------------------------------------- client

    public function store(Request $request, Product $product)
    {
        $data = $request->validate([
            'variant_id' => ['nullable', 'integer'],
            'quantity'   => ['required', 'integer', 'min:1', 'max:100'],
            'price'      => ['required', 'numeric', 'min:0.01'],
            'note'       => ['nullable', 'string', 'max:300'],
        ]);

        $offer = $this->offers->create($request->user(), $product, $data['variant_id'] ?? null, (int) $data['quantity'], (float) $data['price'], $data['note'] ?? null);

        return response()->json($this->offers->toApi($offer->fresh(), $request->user()), 201);
    }

    public function mine(Request $request)
    {
        $user = $request->user();

        return response()->json(['data' => PriceOffer::with(['product.images', 'variant', 'vendor.vendorProfile'])
            ->where('client_id', $user->id)->latest('id')->limit(100)->get()
            ->map(fn (PriceOffer $o) => $this->offers->toApi($o, $user))->values()]);
    }

    /** Offre en cours (ou prix accepté) sur ce produit : affichée sur la fiche. */
    public function forProduct(Request $request, Product $product)
    {
        $offer = PriceOffer::where('client_id', $request->user()->id)->where('product_id', $product->id)
            ->whereIn('status', array_merge(PriceOffer::OPEN, ['accepted']))->latest('id')->first();

        return response()->json(['offer' => $offer ? $this->offers->toApi($offer, $request->user()) : null]);
    }

    public function clientRespond(Request $request, PriceOffer $offer)
    {
        abort_unless((int) $offer->client_id === (int) $request->user()->id, 404);
        $data = $request->validate([
            'action' => ['required', Rule::in(['accept', 'refuse', 'counter', 'cancel'])],
            'price'  => ['nullable', 'numeric', 'min:0.01', 'required_if:action,counter'],
        ]);

        $offer = $data['action'] === 'cancel'
            ? $this->offers->cancel($offer)
            : $this->offers->clientRespond($offer, $data['action'], isset($data['price']) ? (float) $data['price'] : null);

        return response()->json($this->offers->toApi($offer->fresh(), $request->user()));
    }

    // ---------------------------------------------------------------- boutique

    public function vendorIndex(Request $request)
    {
        $user   = $request->user();
        $status = $request->query('status');   // open | accepted | closed

        $query = PriceOffer::with(['product.images', 'variant', 'client'])->where('vendor_id', $user->id)
            ->when($status === 'open', fn ($q) => $q->whereIn('status', PriceOffer::OPEN))
            ->when($status === 'accepted', fn ($q) => $q->where('status', 'accepted'))
            ->when($status === 'closed', fn ($q) => $q->whereIn('status', ['refused', 'expired', 'cancelled']))
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 WHEN status = 'countered' THEN 1 ELSE 2 END")
            ->latest('id');

        return response()->json([
            'waiting' => PriceOffer::where('vendor_id', $user->id)->where('status', 'pending')->count(),
            'data'    => $query->limit(100)->get()->map(fn (PriceOffer $o) => $this->offers->toApi($o, $user))->values(),
        ]);
    }

    public function vendorRespond(Request $request, PriceOffer $offer)
    {
        abort_unless((int) $offer->vendor_id === (int) $request->user()->id, 404);
        $data = $request->validate([
            'action' => ['required', Rule::in(['accept', 'refuse', 'counter'])],
            'price'  => ['nullable', 'numeric', 'min:0.01', 'required_if:action,counter'],
            'note'   => ['nullable', 'string', 'max:300'],
        ]);

        $offer = $this->offers->vendorRespond($offer, $data['action'], isset($data['price']) ? (float) $data['price'] : null, $data['note'] ?? null);

        return response()->json($this->offers->toApi($offer->fresh(), $request->user()));
    }
}
