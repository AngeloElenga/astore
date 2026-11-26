<?php

namespace App\Console\Commands;

use App\Services\DeliveryPassService;
use Illuminate\Console\Command;

class ExpireDeliveryPasses extends Command
{
    protected $signature = 'delivery-passes:expire';

    protected $description = 'Abonnements livraison des clients : fin de période et rappel 3 jours avant';

    public function handle(DeliveryPassService $passes): int
    {
        $this->info('Abonnements livraison terminés : '.$passes->expire());

        return self::SUCCESS;
    }
}
