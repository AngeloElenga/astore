<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Client\QuoteCheckoutRequest;
use App\Http\Requests\Client\StartPaymentRequest;
use App\Http\Requests\Client\StoreCheckoutRequest;
use App\Http\Resources\CheckoutResource;
use App\Models\Checkout;
use App\Services\CheckoutService;
use App\Services\PaymentService;
use Illuminate\Support\Facades\DB;

class CheckoutController extends Controller
{
    private const RELATIONS = ['orders.items', 'orders.vendor:id,name,rating_average,rating_count', 'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city,offers_pickup,offers_own_delivery,own_delivery_fee,pickup_instructions', 'payments'];

    public function store(StoreCheckoutRequest $request, CheckoutService $checkouts, PaymentService $payments)
    {
        $user = $request->user();
        $address = $request->filled('address_id') ? $user->addresses()->findOrFail($request->validated('address_id')) : null;
        $method = PaymentMethod::from($request->validated('payment_method'));

        $checkout = $checkouts->place(
            $user,
            $address,
            $request->validated('items'),
            $method,
            Currency::from($request->validated('payment_currency')),
            $request->validated('notes'),
            promoCode: $request->input('promo_code'),
            groupDelivery: $request->boolean('grouped_delivery'),
            fulfillment: (array) $request->validated('fulfillment', []),
        );

        if ($method === PaymentMethod::MobileMoney) {
            $payments->initiate(
                $checkout,
                MobileOperator::from($request->validated('operator')),
                $request->validated('phone'),
            );
        }

        return (new CheckoutResource($checkout->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    /** Le frontend interroge cette route toutes les 3 secondes pendant que le client approuve sur son téléphone. */
    public function show(Checkout $checkout)
    {
        $this->authorize('view', $checkout);

        return new CheckoutResource($checkout->load(self::RELATIONS));
    }

    /** Relance un paiement (après un échec), dans le délai du panier. */
    public function pay(StartPaymentRequest $request, Checkout $checkout, PaymentService $payments)
    {
        $payments->initiate(
            $checkout,
            MobileOperator::from($request->validated('operator')),
            $request->validated('phone'),
        );

        return new CheckoutResource($checkout->refresh()->load(self::RELATIONS));
    }

    /** Modes de remise proposés par les boutiques du panier (avant même d'avoir une adresse). */
    public function options(\Illuminate\Http\Request $request, \App\Services\FulfillmentService $fulfillment)
    {
        $ids = collect(explode(',', (string) $request->query('vendors')))->map(fn ($v) => (int) $v)->filter()->unique()->take(20);

        $profiles = \App\Models\VendorProfile::whereIn('user_id', $ids)->get();
        $cash = app(\App\Services\PlatformSettings::class)->all()['cash'];
        $cashPickup = (bool) ($cash['enabled'] ?? false) && (bool) ($cash['pickup_allowed'] ?? false);

        return response()->json(['data' => $profiles->map(fn ($p) => [
            'vendorId' => (int) $p->user_id,
            'name' => $p->business_name,
            'modes' => $fulfillment->modesFor($p),
            'vendorFee' => $p->own_delivery_fee,
            'cashPickup' => $cashPickup,   // espèces acceptées au retrait (sous réserve du plafond de la boutique)
            'pickup' => ['street' => $p->street, 'district' => $p->district, 'commune' => $p->commune, 'city' => $p->city, 'instructions' => $p->pickup_instructions],
        ])->values()]);
    }

    /** Calcule le total exact sans rien enregistrer : tout est annulé à la fin. */
    public function quote(QuoteCheckoutRequest $request, CheckoutService $checkouts)
    {
        $user = $request->user();
        $address = $request->filled('address_id') ? $user->addresses()->findOrFail($request->validated('address_id')) : null;

        DB::beginTransaction();

        try {
            $checkout = $checkouts->place(
                $user,
                $address,
                $request->validated('items'),
                PaymentMethod::from($request->validated('payment_method')),
                Currency::from($request->validated('payment_currency')),
                notes: null,
                promoCode: $request->input('promo_code'),
                groupDelivery: $request->boolean('grouped_delivery'),
                fulfillment: (array) $request->validated('fulfillment', []),
            );

            $data = (new CheckoutResource($checkout->load([
                'orders.items',
                'orders.vendor:id,name',
                'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city,offers_pickup,offers_own_delivery,own_delivery_fee,pickup_instructions',
            ])))->resolve($request);
        } finally {
            // Annule commandes, réservation de stock et notifications : rien ne sort de ce calcul
            DB::rollBack();
        }

        unset($data['id'], $data['payment']);

        // Livraison groupée : proposée au client quand le panier compte plusieurs boutiques proches
        $data['groupedDelivery'] = $checkouts->groupInfo;

        return response()->json($data);
    }
}
