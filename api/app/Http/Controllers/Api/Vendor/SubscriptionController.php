<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Enums\Currency;
use App\Enums\MobileOperator;
use App\Http\Controllers\Controller;
use App\Models\SubscriptionPlan;
use App\Models\VendorSubscription;
use App\Payments\PaymentGateway;
use App\Services\SubscriptionService;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Page « Abonnement » de la boutique (propriétaire seulement : c'est de l'argent). */
class SubscriptionController extends Controller
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function show(Request $request)
    {
        return response()->json($this->subscriptions->summary($request->user()));
    }

    public function trial(Request $request, SubscriptionPlan $plan)
    {
        $this->subscriptions->startTrial($request->user(), $plan);

        return response()->json($this->subscriptions->summary($request->user()->fresh()));
    }

    public function subscribe(Request $request, SubscriptionPlan $plan)
    {
        if ($request->filled('phone')) {
            $request->merge(['phone' => Phone::normalize((string) $request->input('phone'))]);
        }
        $mobile = fn () => $request->input('method') === 'mobile_money';
        $data = $request->validate([
            'period' => ['required', Rule::in(array_keys(SubscriptionPlan::PERIODS))],
            'currency' => ['required', Rule::enum(Currency::class)],
            'method' => ['required', Rule::in(['wallet', 'mobile_money'])],
            'operator' => [Rule::requiredIf($mobile), 'nullable', Rule::enum(MobileOperator::class), Rule::in(app(PaymentGateway::class)->operators())],
            'phone' => [Rule::requiredIf($mobile), 'nullable', 'regex:/^243[0-9]{9}$/'],
        ], ['phone.regex' => "Le numéro de téléphone n'est pas valide."]);

        $sub = $this->subscriptions->subscribe(
            $request->user(), $plan, $data['period'], Currency::from($data['currency']), $data['method'],
            isset($data['operator']) ? MobileOperator::from($data['operator']) : null, $data['phone'] ?? null,
        );

        return response()->json(['subscription' => $sub->load('payments')->toApi()] + $this->subscriptions->summary($request->user()), 201);
    }

    /** Suivi d'un paiement mobile money en cours (la page interroge toutes les 3 secondes). */
    public function status(Request $request, VendorSubscription $subscription)
    {
        abort_unless((int) $subscription->vendor_id === (int) $request->user()->id, 404);

        return response()->json(['subscription' => $subscription->load(['plan', 'payments'])->toApi()]);
    }

    public function autoRenew(Request $request)
    {
        $data = $request->validate(['auto_renew' => ['required', 'boolean']]);
        $this->subscriptions->setAutoRenew($request->user(), (bool) $data['auto_renew']);

        return response()->json($this->subscriptions->summary($request->user()));
    }
}
