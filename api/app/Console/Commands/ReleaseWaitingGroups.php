<?php

namespace App\Console\Commands;

use App\Services\DeliveryService;
use Illuminate\Console\Command;

class ReleaseWaitingGroups extends Command
{
    protected $signature = 'deliveries:release-groups';

    protected $description = 'Livraisons groupées qui attendent une boutique trop longtemps : les colis prêts partent sans elle';

    public function handle(DeliveryService $deliveries): int
    {
        $this->info('Groupes débloqués : '.$deliveries->releaseWaitingGroups());

        return self::SUCCESS;
    }
}
