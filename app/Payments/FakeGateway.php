<?php

namespace App\Payments;

use App\Models\Payment;
use Illuminate\Support\Str;
use App\Payments\PaymentGateway;

/** Passerelle de test : aucun argent réel, aucun appel externe. */
class FakeGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'fake';
    }

    public function charge(Payment $payment): array
    {
        // Un numéro se terminant par 0000 est refusé tout de suite (pour tester l'échec)
        if (str_ends_with($payment->phone, '0000')) {
            return ['reference' => null, 'status' => 'failed', 'reason' => 'refused_by_operator'];
        }

        return ['reference' => 'FAKE-' . strtoupper(Str::random(12)), 'status' => 'pending', 'reason' => null];
    }
}