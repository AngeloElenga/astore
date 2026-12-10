<?php

namespace App\Payments;

use App\Enums\Currency;
use App\Models\Payment;
use App\Models\Payout;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * pawaPay (API v2) : M-Pesa (Vodacom), Airtel Money et Orange Money en RDC, en USD et en CDF.
 * Documentation : https://docs.pawapay.io/v2
 *
 * Règle d'or : en cas de doute (coupure réseau, erreur 5xx), on NE déclare PAS l'échec.
 * Le paiement reste « en attente » et le rapprochement (payments:reconcile) demande le vrai statut.
 */
class PawaPayGateway implements PaymentGateway
{
    /** Nos opérateurs → codes pawaPay pour la RDC */
    public const PROVIDERS = [
        'mpesa' => 'VODACOM_MPESA_COD',
        'airtel_money' => 'AIRTEL_COD',
        'orange_money' => 'ORANGE_COD',
    ];

    public function name(): string
    {
        return 'pawapay';
    }

    public function operators(): array
    {
        return array_keys(self::PROVIDERS);
    }

    public function charge(Payment $payment): array
    {
        $provider = self::PROVIDERS[$payment->operator->value] ?? null;
        if (! $provider) {
            return ['reference' => null, 'status' => 'failed', 'reason' => 'operator_unsupported'];
        }

        try {
            $response = $this->http()->post('/v2/deposits', [
                'depositId' => $payment->id,
                'amount' => $this->amount($payment->amount, $payment->currency, $provider),
                'currency' => $payment->currency->value,
                'payer' => ['type' => 'MMO', 'accountDetails' => ['phoneNumber' => $payment->phone, 'provider' => $provider]],
                'customerMessage' => $this->message(),
                'clientReferenceId' => match (true) {
                    $payment->checkout_id !== null => 'CHK-'.$payment->checkout_id,
                    $payment->delivery_pass_id !== null => 'PASS-'.$payment->delivery_pass_id,
                    default => 'SUB-'.$payment->vendor_subscription_id,
                },
                'metadata' => [match (true) {
                    $payment->checkout_id !== null => ['checkoutId' => (string) $payment->checkout_id],
                    $payment->delivery_pass_id !== null => ['deliveryPassId' => (string) $payment->delivery_pass_id],
                    default => ['subscriptionId' => (string) $payment->vendor_subscription_id],
                }],
            ]);
        } catch (ConnectionException $e) {
            report($e);

            return ['reference' => $payment->id, 'status' => 'pending', 'reason' => null];   // le rapprochement tranchera
        }

        return $this->initiation($response, $payment->id, 'deposit');
    }

    public function payout(Payout $payout): array
    {
        $provider = self::PROVIDERS[$payout->operator->value] ?? null;
        if (! $provider) {
            return ['reference' => null, 'status' => 'failed', 'reason' => 'operator_unsupported'];
        }

        try {
            $response = $this->http()->post('/v2/payouts', [
                'payoutId' => $payout->id,
                'amount' => $this->amount($payout->amount, $payout->currency, $provider),
                'currency' => $payout->currency->value,
                'recipient' => ['type' => 'MMO', 'accountDetails' => ['phoneNumber' => $payout->phone, 'provider' => $provider]],
                'customerMessage' => $this->message(),
                'clientReferenceId' => 'PO-'.substr($payout->id, 0, 8),
            ]);
        } catch (ConnectionException $e) {
            report($e);

            return ['reference' => $payout->id, 'status' => 'pending', 'reason' => null];
        }

        return $this->initiation($response, $payout->id, 'payout');
    }

    public function checkPayment(Payment $payment): ?array
    {
        return $this->check("/v2/deposits/{$payment->id}");
    }

    public function checkPayout(Payout $payout): ?array
    {
        return $this->check("/v2/payouts/{$payout->id}");
    }

    // ------------------------------------------------------------------

    private function initiation($response, string $id, string $kind): array
    {
        $status = $response->json('status');

        if ($response->successful() && in_array($status, ['ACCEPTED', 'DUPLICATE_IGNORED', 'ENQUEUED'], true)) {
            return ['reference' => $id, 'status' => 'pending', 'reason' => null];
        }

        if ($status === 'REJECTED') {
            $code = strtolower((string) $response->json('failureReason.failureCode', 'rejected'));
            Log::warning("pawaPay {$kind} refusé", ['id' => $id, 'code' => $code, 'message' => $response->json('failureReason.failureMessage')]);

            return ['reference' => null, 'status' => 'failed', 'reason' => $code];
        }

        // 401/403 : clé invalide → échec net (rien n'a pu partir) ; 5xx ou réponse illisible → on vérifiera
        if (in_array($response->status(), [400, 401, 403], true)) {
            Log::error("pawaPay {$kind} : requête refusée", ['id' => $id, 'http' => $response->status(), 'body' => $response->json()]);

            return ['reference' => null, 'status' => 'failed', 'reason' => $response->status() === 400 ? 'invalid_request' : 'gateway_auth'];
        }

        Log::warning("pawaPay {$kind} : réponse incertaine, à rapprocher", ['id' => $id, 'http' => $response->status()]);

        return ['reference' => $id, 'status' => 'pending', 'reason' => null];
    }

    private function check(string $path): ?array
    {
        try {
            $response = $this->http()->get($path);
        } catch (ConnectionException) {
            return null;
        }

        if (! $response->successful()) {
            return null;
        }

        if ($response->json('status') === 'NOT_FOUND') {
            // La demande n'est jamais arrivée chez pawaPay : sans risque, c'est un échec
            return ['status' => 'failed', 'amount' => null, 'currency' => null, 'reason' => 'not_found', 'payload' => (array) $response->json()];
        }

        $data = (array) $response->json('data', []);

        return [
            'status' => match ($data['status'] ?? null) {
                'COMPLETED' => 'succeeded',
                'FAILED' => 'failed',
                default => 'pending',   // ACCEPTED, PROCESSING, ENQUEUED, IN_RECONCILIATION
            },
            'amount' => isset($data['amount']) ? (string) $data['amount'] : null,
            'currency' => $data['currency'] ?? null,
            'reason' => isset($data['failureReason']['failureCode']) ? strtolower($data['failureReason']['failureCode']) : null,
            'payload' => $data,
        ];
    }

    private function http(): PendingRequest
    {
        $token = (string) config('payment.pawapay.token');
        throw_if($token === '', new \RuntimeException('PAWAPAY_TOKEN manquant dans .env'));

        return Http::baseUrl(config('payment.pawapay.sandbox') ? 'https://api.sandbox.pawapay.io' : 'https://api.pawapay.io')
            ->withToken($token)
            ->acceptJson()
            ->connectTimeout(10)
            ->timeout(30);
    }

    /** Montant au format pawaPay : chaîne, sans zéro inutile ; M-Pesa en CDF n'accepte pas les décimales. */
    private function amount(string|float $amount, Currency $currency, string $provider): string
    {
        $value = (float) $amount;
        $noDecimals = $currency === Currency::Cdf && $provider === 'VODACOM_MPESA_COD';

        if ($noDecimals || floor($value) == $value) {
            return (string) (int) round($value);
        }

        return number_format($value, 2, '.', '');
    }

    /** Message affiché sur le téléphone du client : 4 à 22 caractères, lettres, chiffres et espaces. */
    private function message(): string
    {
        $text = preg_replace('/[^A-Za-z0-9 ]/', '', (string) config('payment.pawapay.customer_message', 'AStore'));

        return mb_substr(str_pad(trim($text) ?: 'AStore', 4, ' '), 0, 22);
    }
}
