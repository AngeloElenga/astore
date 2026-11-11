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
    ) {}

    /** Répartit l'argent d'une commande livrée. Idempotent : sans effet si déjà fait. */
    public function settle(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($order->settled_at !== null || $order->driver_id === null) {
                return;
            }

            $isCash    = $order->payment_status === OrderPaymentStatus::CashDue;
            $hasEscrow = $order->payment_status === OrderPaymentStatus::Paid && $order->charge_amount !== null;

            $from = $order->currency;
            $pay  = $order->payment_currency ?? $order->currency;
            $rate = (float) ($order->fx_rate ?? 0);

            $charge     = $this->cents($order->charge_amount ?? $order->total);
            $commission = $this->cents($order->commission_amount);
            $delivery   = $this->cents($order->delivery_fee);
            $convert    = fn (int $cents) => $this->fx->roundFor($this->fx->convertCents($cents, $from, $pay, $rate), $pay);

            // Le vendeur et le livreur reçoivent leur valeur au taux de base ; la plateforme garde le reste exact
            $vendor   = $convert($this->cents($order->subtotal) - $commission);
            $driver   = $convert($delivery);
            $platform = $charge - $vendor - $driver;

            if ($platform < 0) {
                throw new \RuntimeException("Répartition incohérente pour la commande {$order->order_number}.");
            }

            $commissionPay = min($convert($commission), $platform);
            $service       = $platform - $commissionPay;

            if ($isCash) {
                // Le livreur a encaissé : il garde ses frais de livraison et doit reverser le reste
                $this->ledger->add(LedgerAccount::DriverCash, $order->driver_id, $pay, $charge - $driver, 'cash_owed', $order);
                // Le vendeur n'est disponible qu'une fois l'argent reversé
                $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendor, 'order_sale', $order, available: false);
                $this->notifier->checkDriverCash($order->driver_id, $pay);
            } else {
                if ($hasEscrow) {
                    $this->ledger->add(LedgerAccount::Escrow, null, $pay, -$charge, 'order_release', $order);
                }
                $this->ledger->add(LedgerAccount::Vendor, $order->vendor_id, $pay, $vendor, 'order_sale', $order);
                $this->ledger->add(LedgerAccount::Driver, $order->driver_id, $pay, $driver, 'order_delivery', $order);
            }

            $this->ledger->add(LedgerAccount::Platform, null, $pay, $commissionPay, 'order_commission', $order);
            $this->ledger->add(LedgerAccount::Platform, null, $pay, $service, 'order_service', $order);

            $order->update(['settled_at' => now(), 'payment_status' => OrderPaymentStatus::Paid]);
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
                    'amount' => ['Le montant dépasse ce que le livreur doit (' . number_format($owed / 100, 2, '.', '') . ' ' . $currency->value . ').'],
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
        $running  = 0;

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