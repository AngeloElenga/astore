<?php

namespace App\Console\Commands;

use App\Services\PaymentService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('payments:expire')]
#[Description('Command description')]
class ExpirePendingPayments extends Command
{
    /**
     * Execute the console command.
     */
    protected $signature = 'payments:expire';

    protected $description = 'Annule les paniers dont le délai de paiement est dépassé';

    public function handle(PaymentService $payments): int
    {
        $this->info($payments->expirePending() . ' panier(s) expiré(s).');

        return self::SUCCESS;
    }
}
