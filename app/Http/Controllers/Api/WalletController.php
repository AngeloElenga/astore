<?php

namespace App\Http\Controllers\Api;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\PayoutRequest;
use App\Models\LedgerEntry;
use App\Models\Payout;
use App\Models\User;
use App\Services\LedgerService;
use App\Services\PayoutService;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    public function show(Request $request, LedgerService $ledger)
    {
        $user    = $request->user();
        $account = $this->account($user);

        $balances = collect(Currency::cases())->mapWithKeys(function (Currency $c) use ($ledger, $user, $account) {
            $total     = $ledger->balance($account, $user->id, $c);
            $available = $ledger->balance($account, $user->id, $c, availableOnly: true);

            $row = ['available' => $available / 100, 'pending' => ($total - $available) / 100];

            if ($user->role === UserRole::Livreur) {
                $row['cashOwed'] = $ledger->balance(LedgerAccount::DriverCash, $user->id, $c) / 100;
            }

            return [$c->value => $row];
        });

        $entries = LedgerEntry::where('account', $account->value)
            ->where('user_id', $user->id)
            ->latest('id')
            ->limit(30)
            ->get()
            ->map(fn (LedgerEntry $e) => [
                'id'          => $e->id,
                'currency'    => $e->currency->value,
                'amount'      => (float) $e->amount,
                'kind'        => $e->kind,
                'orderId'     => $e->order_id,
                'availableAt' => $e->available_at?->toIso8601String(),
                'createdAt'   => $e->created_at->toIso8601String(),
            ]);

        return response()->json(['balances' => $balances, 'entries' => $entries]);
    }

    public function payouts(Request $request)
    {
        $payouts = Payout::where('user_id', $request->user()->id)->latest('id')->paginate(15);

        return response()->json($payouts->through(fn (Payout $p) => self::format($p)));
    }

    public function requestPayout(PayoutRequest $request, PayoutService $payouts)
    {
        $payout = $payouts->request(
            $request->user(),
            Currency::from($request->validated('currency')),
            (int) round(((float) $request->validated('amount')) * 100),
            \App\Enums\MobileOperator::from($request->validated('operator')),
            $request->validated('phone'),
        );

        return response()->json(self::format($payout), 201);
    }

    public static function format(Payout $p): array
    {
        return [
            'id'            => $p->id,
            'type'          => $p->type->value,
            'status'        => $p->status->value,
            'currency'      => $p->currency->value,
            'amount'        => (float) $p->amount,
            'operator'      => $p->operator->value,
            'failureReason' => $p->failure_reason,
            'createdAt'     => $p->created_at->toIso8601String(),
            'completedAt'   => $p->completed_at?->toIso8601String(),
        ];
    }

    private function account(User $user): LedgerAccount
    {
        return $user->role === UserRole::Vendeur ? LedgerAccount::Vendor : LedgerAccount::Driver;
    }
}