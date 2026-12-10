<?php

namespace App\Console\Commands;

use App\Services\PaymentService;
use App\Services\PayoutService;
use Illuminate\Console\Command;

/** Filet de sécurité : si un rappel du fournisseur s'est perdu, on va chercher le statut nous-mêmes. */
class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile';

    protected $description = 'Rapproche les paiements et les envois en attente avec le fournisseur mobile money';

    public function handle(PaymentService $payments, PayoutService $payouts): int
    {
        $a = $payments->reconcile();
        $b = $payouts->reconcile();

        $this->info("Paiements mis à jour : {$a} · Envois mis à jour : {$b}");

        return self::SUCCESS;
    }
}
