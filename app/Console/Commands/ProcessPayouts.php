<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use App\Services\PayoutService;

#[Signature('payouts:process')]
#[Description('Command description')]
class ProcessPayouts extends Command
{
    /**
     * Execute the console command.
     */
    protected $signature = 'payouts:process';

    protected $description = 'Envoie les remboursements et retraits en attente au fournisseur de paiement';

    public function handle(PayoutService $payouts): int
    {
        $this->info($payouts->processPending() . ' versement(s) traité(s).');

        return self::SUCCESS;
    }
}
