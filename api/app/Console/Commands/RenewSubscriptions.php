<?php

namespace App\Console\Commands;

use App\Services\SubscriptionService;
use Illuminate\Console\Command;

class RenewSubscriptions extends Command
{
    protected $signature = 'subscriptions:renew';

    protected $description = 'Abonnements des boutiques : rappels avant la fin, renouvellement par le portefeuille, retour au Gratuit';

    public function handle(SubscriptionService $subscriptions): int
    {
        $s = $subscriptions->renew();
        $this->info("Rappels : {$s['reminded']} · renouvelés : {$s['renewed']} · terminés : {$s['expired']}");

        return self::SUCCESS;
    }
}
