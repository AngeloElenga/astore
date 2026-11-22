<?php

namespace App\Services;

use App\Enums\DeliveryStatus;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\Payout;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Livraison ratée (client absent, refus, mauvaise adresse) et colis perdu.
 *
 * Ratée par la faute du client : le colis revient à la boutique, le stock est remis, le client est remboursé
 * SAUF les frais de livraison (le livreur a fait la course), et le livreur est payé pour la course.
 * Colis perdu ou abîmé par le livreur : le client est remboursé en entier, la boutique est indemnisée,
 * et la perte peut être retenue sur la caution du livreur.
 */
class FailedDeliveryService
{
    public const REASONS = [
        'client_absent'  => ['label' => 'Client absent ou injoignable', 'client_fault' => true],
        'refused'        => ['label' => 'Colis refusé par le client', 'client_fault' => true],
        'wrong_address'  => ['label' => 'Adresse introuvable ou fausse', 'client_fault' => true],
        'other'          => ['label' => 'Autre raison', 'client_fault' => false],
    ];

    public function __construct(
        private LedgerService $ledger,
        private ExchangeRateService $fx,
        private PlatformSettings $settings,
        private Notifier $notifier,
        private DistanceCalculator $distance,
    ) {}

    /** Le livreur signale l'échec : le colis repart à la boutique. */
    public function report(User $driver, Delivery $delivery, string $reason, ?string $note, ?float $lat, ?float $lng): Delivery
    {
        return DB::transaction(function () use ($driver, $delivery, $reason, $note, $lat, $lng) {
            $delivery = Delivery::whereKey($delivery->id)->lockForUpdate()->firstOrFail();
            abort_unless((int) $delivery->driver_id === (int) $driver->id, 404);
            abort_unless(in_array($delivery->status, [DeliveryStatus::EnCours, DeliveryStatus::Arrivee], true), 409,
                'Signalement possible seulement une fois le colis récupéré, en route ou arrivé.');

            $order = $delivery->order;

            // « Client absent » : il faut être venu jusqu'à l'adresse (si le contrôle de position est activé)
            $s = $this->settings->all();
            if (($s['features']['handover_geofence'] ?? false) && $reason === 'client_absent' && $order->delivery_latitude !== null) {
                abort_if($lat === null || $lng === null, 422, 'Activez votre position pour signaler un client absent.');
                $meters = (int) round($this->distance->km($lat, $lng, $order->delivery_latitude, $order->delivery_longitude) * 1000);
                abort_if($meters > (int) $s['delivery']['handover_radius_m'], 422,
                    "Vous êtes à {$meters} m de l'adresse du client : rendez-vous sur place avant de signaler une absence.");
            }

            $delivery->update([
                'status'         => DeliveryStatus::Retour,
                'failure_reason' => $reason,
                'failure_note'   => $note,
                'failed_at'      => now(),
            ]);

            $label = self::REASONS[$reason]['label'];
            $data  = ['orderId' => $order->id, 'orderNumber' => $order->order_number];
            $clientFault = self::REASONS[$reason]['client_fault'];

            $this->notifier->notify($order->client, 'delivery.failed', "Livraison de {$order->order_number} impossible",
                "{$label}." . ($note ? " « {$note} »." : '') . ' Le colis retourne à la boutique et la commande sera annulée. '
                    . ($clientFault && $order->payment_status === OrderPaymentStatus::Paid ? 'Vous serez remboursé, sauf les frais de livraison (la course a été faite).' : 'Vous serez remboursé si vous aviez payé.'),
                $data);
            $this->notifier->notify($order->vendor, 'delivery.failed', "Le colis {$order->order_number} vous revient",
                "{$label}. {$driver->name} vous rapporte le colis : confirmez sa réception dans la commande pour remettre le stock.", $data);
            foreach (User::adminsWho('orders.manage') as $admin) {
                $this->notifier->notify($admin, 'delivery.failed', "Livraison ratée : {$order->order_number}", "{$label} (signalé par {$driver->name}).", $data);
            }

            return $delivery;
        });
    }

    /** La boutique (ou l'équipe) confirme le retour du colis : annulation, stock, argent. */
    public function settleReturn(Order $order): void
    {
        $delivery = $order->delivery()->where('status', DeliveryStatus::Retour->value)->first();
        if (! $delivery) {
            return;
        }

        $reason      = $delivery->failure_reason;
        $clientFault = self::REASONS[$reason]['client_fault'] ?? false;
        $pay         = $order->payment_currency ?? $order->currency;
        $convert     = fn (int $cents) => $this->fx->roundFor($this->fx->convertCents($cents, $order->currency, $pay, (float) ($order->fx_rate ?? 0)), $pay);

        $fee         = $convert($this->cents($order->delivery_fee));
        $driverShare = max(0, $fee - min($convert($this->cents($order->delivery_commission_amount)), $fee));
        $payDriver   = $clientFault && (bool) $this->settings->all()['delivery']['failed_driver_paid'] && $order->driver_id;

        if ($order->payment_status === OrderPaymentStatus::Paid && $order->charge_amount !== null) {
            $charge = $this->cents($order->charge_amount);
            $kept   = $clientFault ? min($fee, $charge) : 0;   // faute du client : la livraison n'est pas remboursée

            $this->ledger->add(LedgerAccount::Escrow, null, $pay, -$charge, 'order_refund', $order);
            if ($kept > 0) {
                $this->ledger->add(LedgerAccount::Platform, null, $pay, $kept, 'failed_delivery_fee', $order);
            }
            $this->refund($order, $charge - $kept);
            $order->update(['payment_status' => OrderPaymentStatus::Refunded]);
        }

        // Le livreur a fait la course : il est payé (sur les frais gardés, ou par AStore pour une commande en espèces)
        if ($payDriver && $driverShare > 0) {
            $this->ledger->add(LedgerAccount::Platform, null, $pay, -$driverShare, 'failed_delivery_driver', $order);
            $this->ledger->add(LedgerAccount::Driver, $order->driver_id, $pay, $driverShare, 'failed_delivery_driver', $order,
                availableAt: now()->addHours((int) $this->settings->all()['payout']['hold_hours']));
        }

        if ($clientFault) {
            $order->client?->increment('failed_deliveries');
        }

        $delivery->update(['status' => DeliveryStatus::Retournee, 'returned_at' => now()]);
    }

    /** L'équipe déclare le colis perdu ou abîmé pendant la livraison. */
    public function declareLost(Order $order, User $admin, string $reason, int $depositDeductionCents): void
    {
        $pay = $order->payment_currency ?? $order->currency;
        $convert = fn (int $cents) => $this->fx->roundFor($this->fx->convertCents($cents, $order->currency, $pay, (float) ($order->fx_rate ?? 0)), $pay);

        // La boutique a remis le colis : elle est payée comme une vente (moins la commission), aux frais d'AStore
        $vendorShare = $convert($this->cents($order->subtotal) - ($order->discount_funded_by === 'vendor' ? $this->cents($order->discount_amount ?? 0) : 0) - $this->cents($order->commission_amount));
        if ($vendorShare > 0) {
            $this->ledger->add(LedgerAccount::Platform, null, $pay, -$vendorShare, 'lost_parcel_vendor', $order, note: $reason);
            $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendorShare, 'lost_parcel_vendor', $order, note: $reason);
        }

        // Retenue sur la caution du livreur, si l'équipe le décide
        if ($depositDeductionCents > 0 && $order->driver) {
            app(DepositService::class)->deduct($order->driver, $pay, $depositDeductionCents, "Colis perdu {$order->order_number} : {$reason}");
        }

        $data = ['orderId' => $order->id, 'orderNumber' => $order->order_number];
        $this->notifier->notify($order->vendor, 'delivery.lost', "Colis {$order->order_number} perdu",
            'Le colis a été perdu ou abîmé pendant la livraison. Votre part de la vente vous est versée par AStore.', $data);
        if ($order->driver) {
            $this->notifier->notify($order->driver, 'delivery.lost', "Colis {$order->order_number} déclaré perdu",
                "L'équipe AStore a déclaré ce colis perdu ou abîmé : {$reason}"
                    . ($depositDeductionCents > 0 ? ' Une retenue a été faite sur votre caution.' : ''), $data);
        }
    }

    private function refund(Order $order, int $cents): void
    {
        if ($cents <= 0) {
            return;
        }

        $payment = $order->checkout?->payments()->where('status', PaymentStatus::Succeeded->value)->latest('id')->first();
        if (! $payment) {
            return;
        }

        Payout::create([
            'user_id'  => $order->client_id,
            'type'     => PayoutType::Refund,
            'order_id' => $order->id,
            'operator' => $payment->operator,
            'phone'    => $payment->phone,
            'currency' => $order->payment_currency,
            'amount'   => $cents / 100,
            'status'   => PayoutStatus::Pending,
        ]);
    }

    private function cents(string|int|float|null $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
