<?php

namespace App\Http\Controllers\Api\Dev;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class PaymentSimulatorController extends Controller
{
    public function simulate(Request $request, Payment $payment, PaymentService $payments)
    {
        $data = $request->validate([
            'outcome' => ['required', 'in:succeeded,failed'],
            'amount'  => ['nullable', 'numeric'],   // pour tester un montant incorrect
        ]);

        $payments->applyResult(
            $payment->id,
            $data['outcome'],
            (string) ($data['amount'] ?? $payment->amount),
            $payment->currency->value,
            ['simulated' => true, 'reason' => 'declined_by_user'],
        );

        $payment->refresh();

        return response()->json([
            'id'            => $payment->id,
            'status'        => $payment->status->value,
            'failureReason' => $payment->failure_reason,
        ]);
    }
}