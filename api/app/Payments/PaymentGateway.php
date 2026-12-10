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

    /**
     * Demande au fournisseur où en est un paiement (source de vérité, utilisée par les rappels et le rapprochement).
     *
     * @return array{status: 'succeeded'|'failed'|'pending', amount: ?string, currency: ?string, reason: ?string, payload: array}|null null = inconnu / non pris en charge
     */
    public function checkPayment(Payment $payment): ?array;

    /** Même chose pour un envoi d'argent. */
    public function checkPayout(Payout $payout): ?array;

    /** Opérateurs mobile money acceptés par ce fournisseur (valeurs de MobileOperator). @return string[] */
    public function operators(): array;
}
