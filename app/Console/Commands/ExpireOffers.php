<?php

namespace App\Console\Commands;

use App\Services\PriceOfferService;
use Illuminate\Console\Command;

class ExpireOffers extends Command
{
    protected $signature = 'offers:expire';

    protected $description = 'Ferme les négociations sans réponse et les prix acceptés non commandés à temps';

    public function handle(PriceOfferService $offers): int
    {
        $this->info('Négociations closes : ' . $offers->expire());

        return self::SUCCESS;
    }
}
