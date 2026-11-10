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

class CheckoutController extends Controller
{
    private const RELATIONS = ['orders.items', 'orders.vendor:id,name', 'payments'];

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
}