<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class PaymentWebhookController extends Controller
{
    public function handle(Request $request, PaymentService $payments)
    {
        $secret = (string) config('payment.webhook_secret');

        abort_if($secret === '', 500, 'Webhook non configuré.');

        $expected = hash_hmac('sha256', $request->getContent(), $secret);

        abort_unless(hash_equals($expected, (string) $request->header('X-Signature')), 403, 'Signature invalide.');

        $data = $request->validate([
            'reference' => ['required', 'uuid'],                  // l'identifiant de NOTRE paiement
            'status'    => ['required', 'in:succeeded,failed'],
            'amount'    => ['nullable', 'numeric'],
            'currency'  => ['nullable', 'string', 'size:3'],
            'reason'    => ['nullable', 'string', 'max:100'],
        ]);

        $payment = $payments->applyResult(
            $data['reference'],
            $data['status'],
            isset($data['amount']) ? (string) $data['amount'] : null,
            $data['currency'] ?? null,
            $request->all(),
        );

        abort_unless($payment, 404, 'Paiement inconnu.');

        return response()->json(['ok' => true]);
    }
}