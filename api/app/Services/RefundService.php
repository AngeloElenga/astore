<?php

namespace App\Services;

use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Models\DeliveryPass;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Payout;
use Illuminate\Support\Facades\DB;

class RefundService
{
    public function __construct(private LedgerService $ledger) {}

    /** Si la commande avait été payée à l'avance, rembourse le client (appelé à l'annulation). */
    public function refundIfPaid(Order $order): void
    {
        if ($order->payment_status !== OrderPaymentStatus::Paid || $order->charge_amount === null) {
            return;
        }

        $payment = $order->checkout?->payments()
            ->where('status', PaymentStatus::Succeeded->value)
            ->latest('id')
            ->first();

        if (! $payment) {
            return;
        }

        $this->ledger->add(
            LedgerAccount::Escrow, null, $order->payment_currency,
            -(int) round(((float) $order->charge_amount) * 100), 'order_refund', $order
        );

        Payout::create([
            'user_id' => $order->client_id,
            'type' => PayoutType::Refund,
            'order_id' => $order->id,
            'operator' => $payment->operator,
            'phone' => $payment->phone,
            'currency' => $order->payment_currency,
            'amount' => $order->charge_amount,
            'status' => PayoutStatus::Pending,
        ]);

        $order->update(['payment_status' => OrderPaymentStatus::Refunded]);
    }

    /** Rembourse un paiement « à examiner » (arrivé en retard ou au mauvais montant). */
    public function refundPayment(Payment $payment): Payout
    {
        return DB::transaction(function () use ($payment) {
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

            abort_unless($payment->status === PaymentStatus::Review, 409, 'Seul un paiement « à examiner » peut être remboursé ainsi.');

            $payment->update(['status' => PaymentStatus::Refunded]);

            return Payout::create([
                // Paiement d'un panier : le client ; paiement d'un abonnement : la boutique
                'user_id' => $payment->checkout?->client_id ?? $payment->subscription?->vendor_id
                    ?? DeliveryPass::whereKey($payment->delivery_pass_id)->value('user_id'),
                'type' => PayoutType::Refund,
                'operator' => $payment->operator,
                'phone' => $payment->phone,
                'currency' => $payment->currency,
                'amount' => $payment->amount,
                'status' => PayoutStatus::Pending,
            ]);
        });
    }
}
