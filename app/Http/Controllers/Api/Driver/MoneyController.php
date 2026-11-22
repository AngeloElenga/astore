<?php

namespace App\Http\Controllers\Api\Driver;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Http\Controllers\Controller;
use App\Models\LedgerEntry;
use App\Models\Rating;
use App\Services\DeliveryService;
use App\Services\DepositService;
use App\Services\LedgerService;
use App\Services\PlatformSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Ce que le livreur doit savoir : sa caution, ses espèces à reverser, son niveau et ses notes. */
class MoneyController extends Controller
{
    public function show(Request $request, DepositService $deposits, LedgerService $ledger, PlatformSettings $settings, DeliveryService $deliveries)
    {
        $driver = $request->user();
        $config = $settings->all();

        $balances = collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [$c->value => [
            'deposit'  => $deposits->balance($driver, $c) / 100,
            'cashOwed' => $ledger->balance(LedgerAccount::DriverCash, $driver->id, $c) / 100,
        ]]);

        $history = LedgerEntry::query()
            ->where('user_id', $driver->id)
            ->whereIn('account', [LedgerAccount::DriverDeposit->value, LedgerAccount::DriverCash->value])
            ->latest('id')
            ->limit(30)
            ->get()
            ->map(fn (LedgerEntry $e) => [
                'id'        => $e->id,
                'account'   => $e->account->value,
                'kind'      => $e->kind,
                'currency'  => $e->currency->value,
                'amount'    => (float) $e->amount,
                'note'      => $e->note,
                'orderId'   => $e->order_id,
                'createdAt' => $e->created_at->toIso8601String(),
            ]);

        $ratings = Rating::with('rater:id,name')
            ->where('ratee_id', $driver->id)
            ->where('is_hidden', false)
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (Rating $r) => [
                'score'     => $r->score,
                'comment'   => $r->comment,
                'author'    => Str::before((string) $r->rater?->name, ' '),
                'createdAt' => $r->created_at->toIso8601String(),
            ]);

        $done = $deliveries->confirmedCount($driver);

        return response()->json([
            'balances'          => $balances,
            'depositMin'        => $config['driver']['deposit_min'],
            'cashLimit'         => $config['cash']['driver_max_holding'],
            'warnPercent'       => (int) ($config['cash']['warn_at_percent'] ?? 80),
            'remitInstructions' => $config['driver']['remit_instructions'] ?? null,
            'history'           => $history,
            'level'             => [
                'confirmedDeliveries' => $done,
                'trustedAfter'        => (int) $config['driver']['trusted_after'],
                'isTrusted'           => $done >= (int) $config['driver']['trusted_after'],
                'highValue'           => $config['driver']['high_value'],
            ],
            'rating'            => [
                'average' => $driver->rating_average !== null ? (float) $driver->rating_average : null,
                'count'   => (int) $driver->rating_count,
            ],
            'ratings'           => $ratings,
        ]);
    }
}
