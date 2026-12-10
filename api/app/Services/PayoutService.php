<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\MobileOperator;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Enums\UserRole;
use App\Models\Payout;
use App\Models\User;
use App\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PayoutService
{
    public function __construct(
        private PaymentGateway $gateway,
        private LedgerService $ledger,
        private PlatformSettings $settings,
        private Notifier $notifier,
        private GatewayFeeService $fees,
    ) {}

    /** Un vendeur ou un livreur demande à retirer de l'argent vers son mobile money. */
    public function request(User $user, Currency $currency, int $cents, MobileOperator $operator, string $phone): Payout
    {
        $minimum = (int) round(((float) $this->settings->all()['payout']['minimum'][$currency->value]) * 100);
        $isVendor = $user->role === UserRole::Vendeur;
        $account = $isVendor ? LedgerAccount::Vendor : LedgerAccount::Driver;

        return DB::transaction(function () use ($user, $currency, $cents, $operator, $phone, $minimum, $isVendor, $account) {
            User::whereKey($user->id)->lockForUpdate()->first();   // un retrait à la fois par personne

            $available = $this->ledger->balance($account, $user->id, $currency, availableOnly: true);

            if ($cents < $minimum) {
                throw ValidationException::withMessages([
                    'amount' => ['Retrait minimum : '.number_format($minimum / 100, 2, '.', '').' '.$currency->value.'.'],
                ]);
            }

            if ($cents > $available) {
                throw ValidationException::withMessages([
                    'amount' => ['Solde disponible insuffisant ('.number_format($available / 100, 2, '.', '').' '.$currency->value.').'],
                ]);
            }

            $payout = Payout::create([
                'user_id' => $user->id,
                'type' => $isVendor ? PayoutType::Vendor : PayoutType::Driver,
                'operator' => $operator,
                'phone' => $phone,
                'currency' => $currency,
                'amount' => number_format($cents / 100, 2, '.', ''),
                'status' => PayoutStatus::Pending,
            ]);

            // L'argent quitte le portefeuille tout de suite : on ne peut pas retirer deux fois le même solde
            $this->ledger->add($account, $user->id, $currency, -$cents, 'payout', null, $payout->id);

            return $payout;
        });
    }

    /** Envoie les versements en attente au fournisseur (lancé chaque minute par le planificateur). */
    public function processPending(): int
    {
        $ids = Payout::where('status', PayoutStatus::Pending->value)->orderBy('created_at')->limit(50)->pluck('id');

        foreach ($ids as $id) {
            $this->process($id);
        }

        return $ids->count();
    }

    /** Relance un remboursement échoué. */
    public function retry(Payout $payout): Payout
    {
        abort_unless(
            $payout->type === PayoutType::Refund && $payout->status === PayoutStatus::Failed,
            409,
            'Seul un remboursement échoué peut être relancé.'
        );

        $payout->update(['status' => PayoutStatus::Pending, 'failure_reason' => null, 'completed_at' => null]);

        return $payout->refresh();
    }

    private function process(string $id): void
    {
        $payout = DB::transaction(function () use ($id) {
            $payout = Payout::whereKey($id)->lockForUpdate()->first();

            if (! $payout || $payout->status !== PayoutStatus::Pending) {
                return null;
            }

            $payout->update(['status' => PayoutStatus::Processing]);

            return $payout;
        });

        if (! $payout) {
            return;
        }

        // L'appel au fournisseur se fait hors transaction
        try {
            $result = $this->gateway->payout($payout);
        } catch (\Throwable $e) {
            report($e);
            $result = ['reference' => null, 'status' => 'failed', 'reason' => 'gateway_error'];
        }

        $this->finish($payout, $result);
    }

    /**
     * Résultat final annoncé par le fournisseur (rappel ou rapprochement) pour un envoi en cours.
     * Le résultat vient TOUJOURS d'une vérification auprès du fournisseur, jamais du seul contenu d'un rappel.
     */
    public function applyGatewayResult(Payout $payout, array $check): void
    {
        if ($check['status'] === 'pending') {
            return;
        }

        $this->finish($payout, [
            'status' => $check['status'],
            'reference' => $payout->provider_reference ?? $payout->id,
            'reason' => $check['reason'] ?? 'declined',
        ]);
    }

    /** Envois restés « en cours » : on demande leur vrai statut au fournisseur. */
    public function reconcile(int $olderThanMinutes = 3): int
    {
        $count = 0;

        Payout::where('status', PayoutStatus::Processing->value)
            ->where('updated_at', '<=', now()->subMinutes($olderThanMinutes))
            ->orderBy('updated_at')->limit(100)->get()
            ->each(function (Payout $payout) use (&$count) {
                $check = $this->gateway->checkPayout($payout);
                if ($check && $check['status'] !== 'pending') {
                    $this->applyGatewayResult($payout, $check);
                    $count++;
                }
            });

        return $count;
    }

    private function finish(Payout $payout, array $result): void
    {
        DB::transaction(function () use ($payout, $result) {
            $payout = Payout::whereKey($payout->id)->lockForUpdate()->first();

            // Idempotent : un rappel en double (ou après le rapprochement) ne refait rien
            if (! $payout || $payout->status !== PayoutStatus::Processing) {
                return;
            }

            if ($result['status'] === 'succeeded') {
                // Le fournisseur facture aussi le versement. Le vendeur ou le
                // livreur reçoit son montant entier : le frais est pour AStore.
                $fee = $this->fees->forPayout($payout);

                $payout->update([
                    'status' => PayoutStatus::Succeeded,
                    'provider_reference' => $result['reference'],
                    'completed_at' => now(),
                    'fee_amount' => number_format($fee['cents'] / 100, 2, '.', ''),
                    'fee_source' => $fee['source'],
                ]);

                if ($fee['cents'] > 0) {
                    $this->ledger->add(
                        LedgerAccount::Platform, null, $payout->currency, -$fee['cents'],
                        'payout_fee', null, $payout->id,
                        note: 'Frais de versement pris en charge par AStore'
                    );
                }

                $this->notifier->payoutFinished($payout->refresh());

                return;
            }

            if ($result['status'] === 'pending') {
                $payout->update(['provider_reference' => $result['reference']]);   // reste « processing »

                return;
            }

            $payout->update([
                'status' => PayoutStatus::Failed,
                'failure_reason' => $result['reason'],
                'completed_at' => now(),
            ]);

            // Un retrait échoué retourne dans le portefeuille ; un remboursement reste dû (l'admin le relance)
            if ($payout->type !== PayoutType::Refund) {
                $account = $payout->type === PayoutType::Vendor ? LedgerAccount::Vendor : LedgerAccount::Driver;

                $this->ledger->add(
                    $account, $payout->user_id, $payout->currency,
                    (int) round(((float) $payout->amount) * 100), 'payout_reversal', null, $payout->id
                );
            }
            $this->notifier->payoutFinished($payout->refresh());
        });
    }
}
