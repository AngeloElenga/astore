<?php

namespace App\Payments;

use App\Models\Payment;
use App\Models\Payout;

interface PaymentGateway
{
    public function name(): string;

    /** Demande un paiement au client. @return array{reference: ?string, status: 'pending'|'failed', reason: ?string} */
    public function charge(Payment $payment): array;

    /** Envoie de l'argent vers un portefeuille (remboursement ou retrait). @return array{reference: ?string, status: 'succeeded'|'pending'|'failed', reason: ?string} */
    public function payout(Payout $payout): array;
}