<?php

namespace App\Payments;

use App\Models\Payment;

interface PaymentGateway
{
    public function name(): string;

    /**
     * Envoie la demande de paiement au client.
     *
     * @return array{reference: ?string, status: 'pending'|'failed', reason: ?string}
     */
    public function charge(Payment $payment): array;
}