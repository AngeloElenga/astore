<?php

namespace App\Services;

use App\Enums\CheckoutStatus;
use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\MobileOperator;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Checkout;
use App\Models\Order;
use App\Models\Payment;
use App\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        private PaymentGateway $gateway,
        private OrderWorkflow $workflow,
        private LedgerService $ledger,
        private Notifier $notifier,
        private EmailNotifier $emails,
        private GatewayFeeService $fees,
    ) {}

    /** Démarre (ou relance) un paiement mobile money pour un panier. */
    public function initiate(Checkout $checkout, MobileOperator $operator, string $phone): Payment
    {
        $payment = DB::transaction(function () use ($checkout, $operator, $phone) {
            $checkout = Checkout::whereKey($checkout->id)->lockForUpdate()->firstOrFail();

            abort_unless($checkout->status === CheckoutStatus::PendingPayment, 409, "Ce panier n'attend plus de paiement.");
            abort_if($checkout->expires_at->isPast(), 409, 'Le délai de paiement est dépassé.');
            abort_if(
                $checkout->payments()->where('status', PaymentStatus::Pending->value)->exists(),
                409,
                'Un paiement est déjà en cours pour ce panier.'
            );

            return $checkout->payments()->create([
                'provider' => $this->gateway->name(),
                'operator' => $operator,
                'phone' => $phone,
                'currency' => $checkout->payment_currency,
                'amount' => $checkout->total,
                'status' => PaymentStatus::Pending,
            ]);
        });

        // L'appel au fournisseur se fait HORS transaction (il peut être lent)
        try {
            $result = $this->gateway->charge($payment);
        } catch (\Throwable $e) {
            report($e);
            $result = ['reference' => null, 'status' => 'failed', 'reason' => 'gateway_error'];
        }

        $payment->update($result['status'] === 'failed'
            ? ['status' => PaymentStatus::Failed, 'failure_reason' => $result['reason'], 'completed_at' => now()]
            : ['provider_reference' => $result['reference']]);

        return $payment->refresh();
    }

    /**
     * Applique le résultat d'un paiement annoncé par le fournisseur (webhook ou simulateur).
     * Idempotent : recevoir deux fois le même résultat ne change rien.
     */
    public function applyResult(
        string $paymentId,
        string $outcome,
        ?string $amount,
        ?string $currency,
        array $payload = []
    ): ?Payment {
        $payment = Payment::find($paymentId);

        if (! $payment) {
            return null;
        }

        // Paiement d'un abonnement de boutique (pas de panier)
        if ($payment->vendor_subscription_id !== null) {
            return app(SubscriptionService::class)->applyPayment($payment, $outcome, $amount, $currency, $payload);
        }
        // Paiement d'un abonnement livraison (client)
        if ($payment->delivery_pass_id !== null) {
            return app(DeliveryPassService::class)->applyPayment($payment, $outcome, $amount, $currency, $payload);
        }

        return DB::transaction(function () use ($payment, $outcome, $amount, $currency, $payload) {
            // Même ordre de verrous partout : le panier d'abord, puis le paiement
            $checkout = Checkout::whereKey($payment->checkout_id)->lockForUpdate()->firstOrFail();
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if ($payment->status !== PaymentStatus::Pending) {
                // Succès annoncé après un échec ou une expiration : l'argent est pris, la commande est annulée
                if ($outcome === 'succeeded'
                    && in_array($payment->status, [PaymentStatus::Failed, PaymentStatus::Expired], true)) {
                    $payment->update([
                        'status' => PaymentStatus::Review,
                        'failure_reason' => 'late_success',
                        'provider_payload' => $payload,
                    ]);

                    $this->notifier->paymentToReview($payment); //
                }

                return $payment; // doublon : rien à faire
            }

            if ($outcome === 'failed') {
                $payment->update([
                    'status' => PaymentStatus::Failed,
                    'failure_reason' => $payload['reason'] ?? 'declined',
                    'completed_at' => now(),
                    'provider_payload' => $payload,
                ]);

                return $payment;
            }

            // Succès annoncé : on vérifie le montant et la devise avant de croire
            $amountOk = ($amount === null || $this->cents($amount) === $this->cents($payment->amount))
                && ($currency === null || $currency === $payment->currency->value);

            if (! $amountOk || $checkout->status !== CheckoutStatus::PendingPayment) {
                $payment->update([
                    'status' => PaymentStatus::Review,
                    'failure_reason' => $amountOk ? 'late_success' : 'amount_mismatch',
                    'completed_at' => now(),
                    'provider_payload' => $payload,
                ]);

                $this->notifier->paymentToReview($payment);

                return $payment;
            }

            $payment->update([
                'status' => PaymentStatus::Succeeded,
                'completed_at' => now(),
                'provider_payload' => $payload,
            ]);

            // Frais du fournisseur, à la charge d'AStore : le client a payé le
            // prix affiché et le vendeur touchera sa part entière. Sans cette
            // ligne, le revenu de la plateforme serait compté brut.
            $fee = $this->fees->forPayment($payment->refresh());
            $payment->update([
                'fee_amount' => number_format($fee['cents'] / 100, 2, '.', ''),
                'fee_source' => $fee['source'],
                'net_amount' => number_format($this->fees->netOf($payment, $fee['cents']) / 100, 2, '.', ''),
            ]);

            if ($fee['cents'] > 0) {
                $this->ledger->add(
                    LedgerAccount::Platform, null, $payment->currency, -$fee['cents'],
                    'payment_fee', note: 'Frais '.$payment->provider.' pris en charge par AStore'
                );
            }

            $checkout->update(['status' => CheckoutStatus::Paid, 'paid_at' => now()]);

            $checkoutOrders = Order::with('vendor')->where('checkout_id', $checkout->id)->get();
            $held = $checkoutOrders->where('group_hold', true);

            foreach ($checkoutOrders as $order) {
                // Achat groupé : le vendeur ne la reçoit qu'une fois le groupe complet
                if (! $order->group_hold) {
                    $this->notifier->newOrder($order);
                }
                $this->emails->receipt($order);
            }

            $this->notifier->notify(
                $checkout->client,
                'payment.confirmed',
                'Paiement confirmé',
                'Nous avons bien reçu '.number_format((float) $payment->amount, $payment->currency === Currency::Cdf ? 0 : 2, ',', ' ')
                    .($payment->currency === Currency::Cdf ? ' FC' : ' USD')
                    .($held->isNotEmpty()
                        ? ". Votre place dans l'achat groupé est réservée : la commande part chez le vendeur dès que le groupe est complet."
                        : '. Votre commande est envoyée au vendeur : nous vous prévenons dès qu\'il l\'accepte.'),
                ['checkoutId' => $checkout->id]
            );

            foreach (Order::where('checkout_id', $checkout->id)->get() as $order) {
                // L'argent du client est bloqué (séquestre) en attendant la livraison
                $this->ledger->add(
                    LedgerAccount::Escrow, null, $order->payment_currency,
                    $this->cents($order->charge_amount), 'payment_received', $order
                );
            }

            Order::where('checkout_id', $checkout->id)
                ->update(['payment_status' => OrderPaymentStatus::Paid->value]);

            // Achat groupé : ce paiement compte dans le groupe (et le complète peut-être)
            foreach ($held as $order) {
                app(GroupBuyService::class)->paid($order->fresh());
            }

            // Cadeau d'une liste d'envies : l'organisateur est prévenu
            foreach ($checkoutOrders as $order) {
                if ($order->items()->whereNotNull('wishlist_item_id')->exists()) {
                    DB::afterCommit(fn () => app(WishlistService::class)->giftPlaced($order->fresh()));
                }
            }

            return $payment;
        });
    }

    /**
     * Demande au fournisseur le vrai statut d'un paiement et l'applique (rappel reçu ou rapprochement).
     * Un rappel n'est jamais cru sur parole : seul le statut lu chez le fournisseur compte.
     */
    public function syncWithGateway(Payment $payment): ?Payment
    {
        $check = $this->gateway->checkPayment($payment);

        if (! $check || $check['status'] === 'pending') {
            return null;
        }

        return $this->applyResult(
            $payment->id,
            $check['status'],
            $check['amount'],
            $check['currency'],
            $check['payload'] + ['reason' => $check['reason']],
        );
    }

    /** Paiements encore « en attente » depuis quelques minutes, ou expirés depuis peu (succès tardif possible). */
    public function reconcile(): int
    {
        $count = 0;

        Payment::where('provider', $this->gateway->name())
            ->where(fn ($q) => $q
                ->where(fn ($q) => $q->where('status', PaymentStatus::Pending->value)->where('created_at', '<=', now()->subMinutes(2)))
                ->orWhere(fn ($q) => $q->where('status', PaymentStatus::Expired->value)->where('completed_at', '>=', now()->subHours(2))))
            ->orderBy('created_at')->limit(100)->get()
            ->each(function (Payment $payment) use (&$count) {
                $before = $payment->status;
                $after = $this->syncWithGateway($payment)?->status;
                // Un paiement expiré que le fournisseur confirme échoué : rien à signaler
                if ($after && $after !== $before) {
                    $count++;
                }
            });

        return $count;
    }

    /** Annule les paniers dont le délai de paiement est écoulé : commandes annulées, stock remis. */
    public function expirePending(): int
    {
        $count = 0;

        Checkout::where('status', CheckoutStatus::PendingPayment->value)
            ->where('expires_at', '<=', now())
            ->pluck('id')
            ->each(function ($id) use (&$count) {
                DB::transaction(function () use ($id, &$count) {
                    $checkout = Checkout::whereKey($id)->lockForUpdate()->first();

                    if (! $checkout || $checkout->status !== CheckoutStatus::PendingPayment) {
                        return;
                    }

                    $checkout->payments()
                        ->where('status', PaymentStatus::Pending->value)
                        ->update(['status' => PaymentStatus::Expired->value, 'completed_at' => now()]);

                    foreach ($checkout->orders as $order) {
                        if ($order->status === OrderStatus::EnAttente) {
                            $this->workflow->transition($order, OrderStatus::Annulee, null, null, 'Paiement non abouti');
                        }
                    }

                    $checkout->update(['status' => CheckoutStatus::Expired]);
                    $count++;
                });
            });

        return $count;
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
