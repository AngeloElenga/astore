<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Requests\Client\StartPaymentRequest;
use App\Http\Requests\Client\StoreCheckoutRequest;
use App\Http\Resources\CheckoutResource;
use App\Models\Checkout;
use App\Services\CheckoutService;
use App\Services\PaymentService;
use Illuminate\Support\Facades\DB;
use App\Http\Requests\Client\QuoteCheckoutRequest;

class CheckoutController extends Controller
{
    private const RELATIONS = ['orders.items', 'orders.vendor:id,name,rating_average,rating_count', 'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city', 'payments'];

    public function store(StoreCheckoutRequest $request, CheckoutService $checkouts, PaymentService $payments)
    {
        $user    = $request->user();
        $address = $user->addresses()->findOrFail($request->validated('address_id'));
        $method  = PaymentMethod::from($request->validated('payment_method'));

        $checkout = $checkouts->place(
            $user,
            $address,
            $request->validated('items'),
            $method,
            Currency::from($request->validated('payment_currency')),
            $request->validated('notes'),
            promoCode: $request->input('promo_code'),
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

    /** Calcule le total exact sans rien enregistrer : tout est annulé à la fin. */
    public function quote(QuoteCheckoutRequest $request, CheckoutService $checkouts)
    {
        $user    = $request->user();
        $address = $user->addresses()->findOrFail($request->validated('address_id'));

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
            );

            $data = (new CheckoutResource($checkout->load([
                'orders.items',
                'orders.vendor:id,name',
                'orders.vendor.vendorProfile:id,user_id,business_name,street,district,city',
            ])))->resolve($request);
        } finally {
            // Annule commandes, réservation de stock et notifications : rien ne sort de ce calcul
            DB::rollBack();
        }

        unset($data['id'], $data['payment']);

        return response()->json($data);
    }
}