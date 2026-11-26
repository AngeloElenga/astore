<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Http\Controllers\Controller;
use App\Models\DeliveryPass;
use App\Payments\PaymentGateway;
use App\Services\DeliveryPassService;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Abonnement livraison du client (frais de livraison réduits). */
class DeliveryPassController extends Controller
{
    public function __construct(private DeliveryPassService $passes) {}

    public function show(Request $request)
    {
        return response()->json($this->passes->summary($request->user()));
    }

    public function store(Request $request)
    {
        if ($request->filled('phone')) {
            $request->merge(['phone' => Phone::normalize((string) $request->input('phone'))]);
        }
        $data = $request->validate([
            'period' => ['required', Rule::in(array_keys(DeliveryPassService::PERIODS))],
            'currency' => ['required', Rule::enum(Currency::class)],
            'operator' => ['required', Rule::enum(MobileOperator::class), Rule::in(app(PaymentGateway::class)->operators())],
            'phone' => ['required', 'regex:/^243[0-9]{9}$/'],
        ], ['phone.regex' => "Le numéro de téléphone n'est pas valide."]);

        $pass = $this->passes->buy($request->user(), $data['period'], Currency::from($data['currency']), MobileOperator::from($data['operator']), $data['phone']);

        return response()->json(['pass' => $pass->toApi()] + $this->passes->summary($request->user()), 201);
    }

    public function status(Request $request, DeliveryPass $pass)
    {
        abort_unless((int) $pass->user_id === (int) $request->user()->id, 404);

        return response()->json(['pass' => $pass->load('payments')->toApi()]);
    }
}
