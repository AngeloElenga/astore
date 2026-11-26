<?php

namespace App\Console\Commands;

use App\Services\GroupBuyService;
use Illuminate\Console\Command;

class ExpireGroupBuys extends Command
{
    protected $signature = 'group-buys:expire';

    protected $description = 'Clôt les achats groupés incomplets à la fin du délai : commandes annulées, stock remis, participants remboursés';

    public function handle(GroupBuyService $groups): int
    {
        $this->info('Achats groupés expirés : '.$groups->expire());

        return self::SUCCESS;
    }
}
