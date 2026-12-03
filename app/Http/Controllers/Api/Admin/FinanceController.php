<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Enums\UserRole;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Controller;
use App\Models\LedgerEntry;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\User;
use App\Services\DepositService;
use App\Services\LedgerService;
use App\Services\PayoutService;
use App\Services\PlatformRevenue;
use App\Services\PlatformSettings;
use App\Services\RefundService;
use App\Services\SettlementService;
use App\Support\AdminLimits;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class FinanceController extends Controller
{
    public function summary(
        Request $request,
        LedgerService $ledger,
        PlatformSettings $settings,
        PlatformRevenue $revenue,
    ) {
        $config = $settings->all();

        // Période du rapport de revenus ; par défaut, depuis le début.
        $period = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);
        $from = isset($period['from']) ? Carbon::parse($period['from'])->startOfDay() : null;
        $to = isset($period['to']) ? Carbon::parse($period['to'])->endOfDay() : null;

        $currencies = collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => [
            'escrowHeld' => $ledger->total(LedgerAccount::Escrow, $c) / 100,        // Argent des clients en attente de livraison
            'platformRevenue' => $ledger->total(LedgerAccount::Platform, $c) / 100,      // Ce que gagne la plateforme
            'owedToVendors' => $ledger->total(LedgerAccount::Vendor, $c) / 100,        // Dû aux vendeurs
            'owedToDrivers' => $ledger->total(LedgerAccount::Driver, $c) / 100,        // Dû aux livreurs
            'driverCashOwed' => $ledger->total(LedgerAccount::DriverCash, $c) / 100,    // Cash total détenu par les livreurs
            'driverDeposits' => $ledger->total(LedgerAccount::DriverDeposit, $c) / 100, // Cautions bloquées
        ]]);

        $owing = LedgerEntry::query()->toBase()
            ->where('account', LedgerAccount::DriverCash->value)
            ->selectRaw('user_id, currency, SUM(amount) as owed')
            ->groupBy('user_id', 'currency')
            ->havingRaw('SUM(amount) > 0')
            ->orderByDesc('owed') // Affiche en premier ceux qui doivent le plus gros montant
            ->get();

        // On récupère aussi le numéro de téléphone pour pouvoir appeler le livreur rapidement
        $drivers = User::whereIn('id', $owing->pluck('user_id'))
            ->get(['id', 'name', 'phone'])
            ->keyBy('id');

        $maxHoldingConfig = $config['cash']['driver_max_holding'] ?? ['USD' => 50, 'CDF' => 120000];
        $warnPercent = $config['cash']['warn_at_percentage'] ?? 80;

        return response()->json([
            'currencies' => $currencies,
            // D'où vient le revenu, et ce qu'AStore prend en charge dessus
            'revenue' => $revenue->all($from, $to),
            'revenuePeriod' => [
                'from' => $from?->toIso8601String(),
                'to' => $to?->toIso8601String(),
            ],
            'driversOwingCash' => $owing->map(function ($r) use ($drivers, $maxHoldingConfig, $warnPercent) {
                $owedAmount = round(((float) $r->owed) / 100, 2); // Correction : conversion centimes -> montant réel
                $limit = (float) ($maxHoldingConfig[$r->currency] ?? 0);
                $ratio = $limit > 0 ? round(($owedAmount / $limit) * 100) : 0;

                return [
                    'driverId' => (int) $r->user_id,
                    'name' => $drivers[$r->user_id]?->name,
                    'phone' => $drivers[$r->user_id]?->phone,
                    'currency' => $r->currency,
                    'owed' => $owedAmount,
                    'limit' => $limit,
                    'percentUsed' => $ratio,
                    'isWarning' => $ratio >= $warnPercent && $ratio < 100, // Ex: orange entre 80% et 99%
                    'isBlocked' => $ratio >= 100,                          // Ex: rouge à 100% ou plus
                ];
            })->values(),
            'payoutsByStatus' => Payout::query()->toBase()
                ->selectRaw('status, COUNT(*) as n')
                ->groupBy('status')
                ->pluck('n', 'status'),
            'paymentsToReview' => Payment::where('status', PaymentStatus::Review->value)->count(),
        ]);
    }

    public function payouts(Request $request)
    {
        $request->validate([
            'status' => ['nullable', Rule::enum(PayoutStatus::class)],
            'type' => ['nullable', Rule::enum(PayoutType::class)],
        ]);

        $payouts = Payout::with('user:id,name')
            ->when($request->query('status'), fn ($q, $v) => $q->where('status', $v))
            ->when($request->query('type'), fn ($q, $v) => $q->where('type', $v))
            ->latest('id')
            ->paginate(20);

        return response()->json($payouts->through(fn (Payout $p) => WalletController::format($p) + [
            'recipient' => $p->user?->name,
            'orderId' => $p->order_id,
        ]));
    }

    public function retryPayout(Payout $payout, PayoutService $payouts)
    {
        return response()->json(WalletController::format($payouts->retry($payout)));
    }

    public function paymentsToReview()
    {
        $payments = Payment::with(['checkout:id,client_id,total', 'subscription:id,vendor_id'])
            ->where('status', PaymentStatus::Review->value)
            ->latest('id')
            ->paginate(20);

        return response()->json($payments->through(fn (Payment $p) => [
            'id' => $p->id,
            'reason' => $p->failure_reason,
            'amount' => (float) $p->amount,
            'currency' => $p->currency->value,
            'clientId' => $p->checkout?->client_id ?? $p->subscription?->vendor_id,
            'kind' => $p->vendor_subscription_id ? 'subscription' : 'checkout',
            'createdAt' => $p->created_at->toIso8601String(),
        ]));
    }

    public function refundPayment(Request $request, Payment $payment, RefundService $refunds)
    {
        AdminLimits::assertCanMove($request->user(), (float) $payment->amount, $payment->currency);

        return response()->json(WalletController::format($refunds->refundPayment($payment)), 201);
    }

    /** L'admin enregistre des espèces reversées par un livreur. */
    public function remitCash(Request $request, User $user, SettlementService $settlement)
    {
        abort_unless($user->role === UserRole::Livreur, 422, "Ce compte n'est pas un livreur.");

        $data = $request->validate([
            'currency' => ['required', Rule::enum(Currency::class)],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);

        $owed = $settlement->recordCashRemittance(
            $user,
            Currency::from($data['currency']),
            (int) round(((float) $data['amount']) * 100),
            $data['note'] ?? null,
        );

        return response()->json(['cashOwed' => $owed / 100]);
    }

    public function receiveDeposit(Request $request, User $user, DepositService $deposits)
    {
        return $this->depositAction($request, $user, fn ($c, $cents, $note) => $deposits->receive($user, $c, $cents, $note));
    }

    public function deductDeposit(Request $request, User $user, DepositService $deposits)
    {
        return $this->depositAction($request, $user, fn ($c, $cents, $note) => $deposits->deduct($user, $c, $cents, $note));
    }

    public function returnDeposit(Request $request, User $user, DepositService $deposits)
    {
        return $this->depositAction($request, $user, fn ($c, $cents, $note) => $deposits->giveBack($user, $c, $cents, $note));
    }

    private function depositAction(Request $request, User $user, \Closure $action)
    {
        abort_unless($user->role === UserRole::Livreur, 422, "Ce compte n'est pas un livreur.");

        $data = $request->validate([
            'currency' => ['required', Rule::enum(Currency::class)],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);

        AdminLimits::assertCanMove($request->user(), (float) $data['amount'], Currency::from($data['currency']));

        $balance = $action(Currency::from($data['currency']), (int) round(((float) $data['amount']) * 100), $data['note'] ?? null);

        return response()->json(['deposit' => $balance / 100]);
    }

    /** Caution et espèces d'un livreur, avec les derniers mouvements. */
    public function driverMoney(User $user, DepositService $deposits, LedgerService $ledger, PlatformSettings $settings)
    {
        abort_unless($user->role === UserRole::Livreur, 422, "Ce compte n'est pas un livreur.");

        $config = $settings->all();

        $balances = collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => [
            'deposit' => $deposits->balance($user, $c) / 100,
            'cashOwed' => $ledger->balance(LedgerAccount::DriverCash, $user->id, $c) / 100,
        ]]);

        $history = LedgerEntry::query()
            ->where('user_id', $user->id)
            ->whereIn('account', [LedgerAccount::DriverDeposit->value, LedgerAccount::DriverCash->value])
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (LedgerEntry $e) => [
                'id' => $e->id,
                'account' => $e->account->value,
                'kind' => $e->kind,
                'currency' => $e->currency->value,
                'amount' => (float) $e->amount,
                'note' => $e->note,
                'createdAt' => $e->created_at->toIso8601String(),
            ]);

        return response()->json([
            'balances' => $balances,
            'depositMin' => $config['driver']['deposit_min'],
            'cashLimit' => $config['cash']['driver_max_holding'] ?? null,
            'history' => $history,
        ]);
    }
}
