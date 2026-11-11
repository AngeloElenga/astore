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
use App\Services\LedgerService;
use App\Services\PayoutService;
use App\Services\RefundService;
use App\Services\SettlementService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FinanceController extends Controller
{
    public function summary(LedgerService $ledger)
    {
        $currencies = collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => [
            'escrowHeld'      => $ledger->total(LedgerAccount::Escrow, $c) / 100,      // argent des clients en attente de livraison
            'platformRevenue' => $ledger->total(LedgerAccount::Platform, $c) / 100,    // ce que gagne la plateforme
            'owedToVendors'   => $ledger->total(LedgerAccount::Vendor, $c) / 100,
            'owedToDrivers'   => $ledger->total(LedgerAccount::Driver, $c) / 100,
            'driverCashOwed'  => $ledger->total(LedgerAccount::DriverCash, $c) / 100,
        ]]);

        $owing = LedgerEntry::query()->toBase()
            ->where('account', LedgerAccount::DriverCash->value)
            ->selectRaw('user_id, currency, SUM(amount) as owed')
            ->groupBy('user_id', 'currency')
            ->havingRaw('SUM(amount) > 0')
            ->get();

        $names = User::whereIn('id', $owing->pluck('user_id'))->pluck('name', 'id');

        return response()->json([
            'currencies'       => $currencies,
            'driversOwingCash' => $owing->map(fn ($r) => [
                'driverId' => (int) $r->user_id,
                'name'     => $names[$r->user_id] ?? null,
                'currency' => $r->currency,
                'owed'     => (float) $r->owed,
            ])->values(),
            'payoutsByStatus'  => Payout::query()->toBase()
                ->selectRaw('status, COUNT(*) as n')->groupBy('status')->pluck('n', 'status'),
            'paymentsToReview' => Payment::where('status', PaymentStatus::Review->value)->count(),
        ]);
    }

    public function payouts(Request $request)
    {
        $request->validate([
            'status' => ['nullable', Rule::enum(PayoutStatus::class)],
            'type'   => ['nullable', Rule::enum(PayoutType::class)],
        ]);

        $payouts = Payout::with('user:id,name')
            ->when($request->query('status'), fn ($q, $v) => $q->where('status', $v))
            ->when($request->query('type'), fn ($q, $v) => $q->where('type', $v))
            ->latest('id')
            ->paginate(20);

        return response()->json($payouts->through(fn (Payout $p) => WalletController::format($p) + [
            'recipient' => $p->user?->name,
            'orderId'   => $p->order_id,
        ]));
    }

    public function retryPayout(Payout $payout, PayoutService $payouts)
    {
        return response()->json(WalletController::format($payouts->retry($payout)));
    }

    public function paymentsToReview()
    {
        $payments = Payment::with('checkout:id,client_id,total')
            ->where('status', PaymentStatus::Review->value)
            ->latest('id')
            ->paginate(20);

        return response()->json($payments->through(fn (Payment $p) => [
            'id'        => $p->id,
            'reason'    => $p->failure_reason,
            'amount'    => (float) $p->amount,
            'currency'  => $p->currency->value,
            'clientId'  => $p->checkout?->client_id,
            'createdAt' => $p->created_at->toIso8601String(),
        ]));
    }

    public function refundPayment(Payment $payment, RefundService $refunds)
    {
        return response()->json(WalletController::format($refunds->refundPayment($payment)), 201);
    }

    /** L'admin enregistre des espèces reversées par un livreur. */
    public function remitCash(Request $request, User $user, SettlementService $settlement)
    {
        abort_unless($user->role === UserRole::Livreur, 422, "Ce compte n'est pas un livreur.");

        $data = $request->validate([
            'currency' => ['required', Rule::enum(Currency::class)],
            'amount'   => ['required', 'numeric', 'min:0.01'],
            'note'     => ['nullable', 'string', 'max:200'],
        ]);

        $owed = $settlement->recordCashRemittance(
            $user,
            Currency::from($data['currency']),
            (int) round(((float) $data['amount']) * 100),
            $data['note'] ?? null,
        );

        return response()->json(['cashOwed' => $owed / 100]);
    }
}