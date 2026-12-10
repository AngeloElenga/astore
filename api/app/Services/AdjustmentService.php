<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\MobileOperator;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Enums\UserRole;
use App\Models\Adjustment;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Payout;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdjustmentService
{
    public function __construct(
        private LedgerService $ledger,
        private Notifier $notifier,
    ) {}

    /** Rembourse un client après livraison ; le coût est réparti entre vendeur, livreur et plateforme. */
    public function refundDelivered(
        User $admin,
        Order $order,
        int $vendorCents,
        int $driverCents,
        int $platformCents,
        string $reason,
        ?MobileOperator $operator = null,
        ?string $phone = null,
    ): Adjustment {
        return DB::transaction(function () use ($admin, $order, $vendorCents, $driverCents, $platformCents, $reason, $operator, $phone) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                $order->status === OrderStatus::Livree && $order->settled_at !== null,
                409,
                'Seule une commande livrée et réglée peut être remboursée ainsi.'
            );

            $currency = $order->payment_currency ?? $order->currency;
            $isCash = $order->checkout?->payment_method === PaymentMethod::Cash;
            $total = $vendorCents + $driverCents + $platformCents;
            $left = $this->cents($order->charge_amount ?? $order->total) - $this->cents($order->refunded_amount);

            $errors = [];

            if ($total <= 0) {
                $errors['vendor_amount'][] = 'Le remboursement doit être supérieur à zéro.';
            } elseif ($total > $left) {
                $errors['vendor_amount'][] = 'Le remboursement dépasse ce qui reste remboursable ('.$this->fmt($left).' '.$currency->value.').';
            }

            if ($vendorCents > $this->remaining($order, LedgerAccount::Vendor, 'order_sale')) {
                $errors['vendor_amount'][] = "La part du vendeur dépasse ce qu'il a reçu pour cette commande.";
            }

            if ($driverCents > 0 && $isCash) {
                $errors['driver_amount'][] = 'Commande payée en espèces : retenez la part du livreur sur sa caution.';
            } elseif ($driverCents > $this->remaining($order, LedgerAccount::Driver, 'order_delivery')) {
                $errors['driver_amount'][] = "La part du livreur dépasse ce qu'il a reçu pour cette commande.";
            }

            if ($errors) {
                throw ValidationException::withMessages($errors);
            }

            // Où envoyer l'argent : le numéro du paiement d'origine, ou celui précisé par l'admin
            if ($operator === null || $phone === null) {
                $payment = $order->checkout?->payments()
                    ->where('status', PaymentStatus::Succeeded->value)
                    ->latest('id')
                    ->first();

                if (! $payment) {
                    throw ValidationException::withMessages([
                        'phone' => ["Précisez l'opérateur et le numéro mobile money du client."],
                    ]);
                }

                $operator = $payment->operator;
                $phone = $payment->phone;
            }

            $adjustment = Adjustment::create([
                'admin_id' => $admin->id,
                'user_id' => $order->client_id,
                'order_id' => $order->id,
                'type' => 'refund',
                'currency' => $currency,
                'amount' => $this->fmt($total),
                'split' => ['vendor' => $vendorCents / 100, 'driver' => $driverCents / 100, 'platform' => $platformCents / 100],
                'reason' => $reason,
            ]);

            $note = "Ajustement #{$adjustment->id} : {$reason}";

            $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $currency, -$vendorCents, 'adjustment_refund', $order, note: $note);
            $this->ledger->add(LedgerAccount::Driver, $order->driver_id, $currency, -$driverCents, 'adjustment_refund', $order, note: $note);
            $this->ledger->add(LedgerAccount::Platform, null, $currency, -$platformCents, 'adjustment_refund', $order, note: $note);

            Payout::create([
                'user_id' => $order->client_id,
                'type' => PayoutType::Refund,
                'order_id' => $order->id,
                'operator' => $operator,
                'phone' => $phone,
                'currency' => $currency,
                'amount' => $this->fmt($total),
                'status' => PayoutStatus::Pending,
            ]);

            $refunded = $this->cents($order->refunded_amount) + $total;

            $order->update([
                'refunded_amount' => $this->fmt($refunded),
                'payment_status' => $refunded >= $this->cents($order->charge_amount ?? $order->total)
                    ? OrderPaymentStatus::Refunded
                    : $order->payment_status,
            ]);

            foreach ([[$order->vendor, $vendorCents], [$order->driver, $driverCents]] as [$user, $cents]) {
                if ($user && $cents > 0) {
                    $this->notifier->notify(
                        $user, 'wallet.adjustment', 'Remboursement client',
                        $this->fmt($cents)." {$currency->value} ont été retirés de votre portefeuille (commande {$order->order_number}) : {$reason}",
                        ['orderId' => $order->id],
                    );
                }
            }

            // Fidélité : les points de cette commande sont repris
            app(LoyaltyService::class)->orderRefunded($order);

            return $adjustment;
        });
    }

    /** Crédit (montant positif) ou débit (négatif) du portefeuille d'un vendeur ou d'un livreur. */
    public function adjustWallet(User $admin, User $user, Currency $currency, int $cents, string $reason, ?Order $order = null): Adjustment
    {
        abort_unless(
            in_array($user->role, [UserRole::Vendeur, UserRole::Livreur], true),
            422,
            'Seuls les vendeurs et les livreurs ont un portefeuille.'
        );
        abort_if($cents === 0, 422, 'Le montant doit être différent de zéro.');

        return DB::transaction(function () use ($admin, $user, $currency, $cents, $reason, $order) {
            User::whereKey($user->id)->lockForUpdate()->first();

            $adjustment = Adjustment::create([
                'admin_id' => $admin->id,
                'user_id' => $user->id,
                'order_id' => $order?->id,
                'type' => 'wallet',
                'currency' => $currency,
                'amount' => $this->fmt($cents),
                'reason' => $reason,
            ]);

            $account = $user->role === UserRole::Vendeur ? LedgerAccount::Vendor : LedgerAccount::Driver;
            $note = "Ajustement #{$adjustment->id} : {$reason}";

            $this->ledger->add($account, $user->id, $currency, $cents, 'adjustment', $order, note: $note);
            $this->ledger->add(LedgerAccount::Platform, null, $currency, -$cents, 'adjustment', $order, note: $note);   // contrepartie

            $this->notifier->notify(
                $user, 'wallet.adjustment',
                $cents > 0 ? 'Votre portefeuille a été crédité' : 'Votre portefeuille a été débité',
                $this->fmt(abs($cents))." {$currency->value} : {$reason}",
                ['adjustmentId' => $adjustment->id],
            );

            return $adjustment;
        });
    }

    /** Ce qu'un compte a reçu pour une commande, moins les remboursements déjà retirés. */
    private function remaining(Order $order, LedgerAccount $account, string $creditKind): int
    {
        return $this->cents(
            LedgerEntry::where('order_id', $order->id)
                ->where('account', $account->value)
                ->whereIn('kind', [$creditKind, 'adjustment_refund'])
                ->sum('amount')
        );
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    private function fmt(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
