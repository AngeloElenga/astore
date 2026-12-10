<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SettlementService
{
    public function __construct(
        private LedgerService $ledger,
        private ExchangeRateService $fx,
        private Notifier $notifier,
        private PlatformSettings $settings,
        private EmailNotifier $emails,
    ) {}

    /** Répartit l'argent d'une commande livrée. Idempotent : sans effet si déjà fait. */
    public function settle(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            // Sans livreur AStore (retrait en boutique, livraison par la boutique) : rien à attendre d'un livreur
            $withDriver = ($order->fulfillment ?? 'driver') === 'driver';
            if ($order->settled_at !== null || ($withDriver && $order->driver_id === null)) {
                return;
            }

            $isCash = $order->payment_status === OrderPaymentStatus::CashDue;
            $hasEscrow = $order->payment_status === OrderPaymentStatus::Paid && $order->charge_amount !== null;

            $from = $order->currency;
            $pay = $order->payment_currency ?? $order->currency;
            $rate = (float) ($order->fx_rate ?? 0);

            $charge = $this->cents($order->charge_amount ?? $order->total);
            $commission = $this->cents($order->commission_amount);
            $convert = fn (int $cents) => $this->fx->roundFor($this->fx->convertCents($cents, $from, $pay, $rate), $pay);

            // Vendeur et livreur reçoivent leur valeur ; la plateforme garde exactement le reste
            $discount = $this->cents($order->discount_amount ?? 0);
            $byVendor = $order->discount_funded_by === 'vendor';

            // Vendeur et livreur reçoivent leur valeur ; la plateforme garde exactement le reste
            $vendor = $convert($this->cents($order->subtotal) - ($byVendor ? $discount : 0) - $commission);
            $deliveryPay = $convert($this->cents($order->delivery_fee));
            $deliveryCut = $withDriver ? min($convert($this->cents($order->delivery_commission_amount)), $deliveryPay) : 0;
            // Bonus heures de pointe / pluie : payé par AStore en plus de la part du livreur
            $bonus = $withDriver ? $convert($this->cents($order->driver_bonus ?? 0)) : 0;
            $driver = $withDriver ? $deliveryPay - $deliveryCut + $bonus : 0;
            // La boutique qui livre elle-même garde ses frais de livraison
            if (! $withDriver) {
                $vendor += $deliveryPay;
            }
            $platform = $charge - $vendor - $driver;

            // Remise payée par AStore : elle est inscrite à part, comme une dépense de promotion
            $promoCost = (! $byVendor && $discount > 0) ? $convert($discount) : 0;
            // Abonnement livraison du client : la remise sur la course est aussi payée par AStore
            $passCost = $convert($this->cents($order->pass_discount_amount ?? 0));
            $gross = $platform + $promoCost + $passCost + $bonus;

            if ($gross - $deliveryCut < 0) {
                throw new \RuntimeException("Répartition incohérente pour la commande {$order->order_number}.");
            }

            $commissionPay = min($convert($commission), $gross - $deliveryCut);
            $service = $gross - $deliveryCut - $commissionPay;

            // L'argent devient retirable après le délai réglé par l'admin (plus tôt pour les livreurs de haut niveau)
            $availableAt = now()->addHours((int) $this->settings->all()['payout']['hold_hours']);
            $driverAvailableAt = $withDriver ? now()->addHours(app(DriverLevelService::class)->holdHours((int) $order->driver_id)) : null;

            if ($isCash && ! $withDriver) {
                // Retrait payé en espèces : la boutique a tout encaissé ; la part d'AStore est déduite de ses prochains gains
                $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendor - $charge, 'pickup_cash_commission', $order);
            } elseif ($isCash) {
                // Le livreur garde sa part nette et reverse le reste (y compris la part de la plateforme sur la livraison)
                $this->ledger->add(LedgerAccount::DriverCash, $order->driver_id, $pay, $charge - $driver, 'cash_owed', $order);
                // Le vendeur n'est disponible qu'une fois l'argent reversé
                $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendor, 'order_sale', $order, available: false);
            } else {
                if ($hasEscrow) {
                    $this->ledger->add(LedgerAccount::Escrow, null, $pay, -$charge, 'order_release', $order);
                }
                $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendor, 'order_sale', $order, availableAt: $availableAt);
                if ($withDriver) {
                    $this->ledger->add(LedgerAccount::Driver, $order->driver_id, $pay, $driver, 'order_delivery', $order, availableAt: $driverAvailableAt);
                }
            }

            $this->ledger->add(LedgerAccount::Platform, null, $pay, $commissionPay, 'order_commission', $order);
            $this->ledger->add(LedgerAccount::Platform, null, $pay, $deliveryCut, 'order_delivery_commission', $order);
            $this->ledger->add(LedgerAccount::Platform, null, $pay, $service, 'order_service', $order);

            if ($promoCost > 0) {
                $this->ledger->add(LedgerAccount::Platform, null, $pay, -$promoCost, 'promo_cost', $order);
            }
            if ($passCost > 0) {
                $this->ledger->add(LedgerAccount::Platform, null, $pay, -$passCost, 'delivery_pass_cost', $order);
            }
            if ($bonus > 0) {
                $this->ledger->add(LedgerAccount::Platform, null, $pay, -$bonus, 'driver_bonus', $order);
            }

            if ($isCash && $withDriver) {
                $this->notifier->checkDriverCash($order->driver_id, $pay);
            }

            $order->update(['settled_at' => now(), 'payment_status' => OrderPaymentStatus::Paid]);

            if ($isCash) {
                $this->emails->receipt($order->refresh());
            }
        });
    }

    /** Un livreur reverse des espèces à la plateforme (saisi par l'admin). Retourne ce qu'il doit encore, en centimes. */
    public function recordCashRemittance(User $driver, Currency $currency, int $cents, ?string $note = null): int
    {
        return DB::transaction(function () use ($driver, $currency, $cents, $note) {
            User::whereKey($driver->id)->lockForUpdate()->first();   // évite deux saisies simultanées

            $owed = $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $currency);

            if ($cents > $owed) {
                throw ValidationException::withMessages([
                    'amount' => ['Le montant dépasse ce que le livreur doit ('.number_format($owed / 100, 2, '.', '').' '.$currency->value.').'],
                ]);
            }

            $this->ledger->add(LedgerAccount::DriverCash, $driver->id, $currency, -$cents, 'cash_remitted', null, null, true, $note);

            $this->releaseVendorShares($driver, $currency);

            return $this->ledger->balance(LedgerAccount::DriverCash, $driver->id, $currency);
        });
    }

    /** Rend disponible la part des vendeurs dont les espèces ont été reversées (les plus anciennes d'abord). */
    private function releaseVendorShares(User $driver, Currency $currency): void
    {
        $base = fn () => LedgerEntry::where('account', LedgerAccount::DriverCash->value)
            ->where('user_id', $driver->id)
            ->where('currency', $currency->value);

        $remitted = -$this->cents($base()->where('kind', 'cash_remitted')->sum('amount'));
        $running = 0;

        foreach ($base()->where('kind', 'cash_owed')->orderBy('id')->get() as $owed) {
            $running += $this->cents($owed->amount);

            if ($running > $remitted) {
                break;
            }

            LedgerEntry::where('account', LedgerAccount::Vendor->value)
                ->where('order_id', $owed->order_id)
                ->whereNull('available_at')
                ->update(['available_at' => now()]);

            Order::whereKey($owed->order_id)->whereNull('cash_remitted_at')->update(['cash_remitted_at' => now()]);
        }
    }

    private function cents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
