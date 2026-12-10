<?php

namespace App\Console\Commands;

use App\Services\VendorVerificationService;
use Illuminate\Console\Command;

class CheckVendorDocuments extends Command
{
    protected $signature = 'kyb:expiry';

    protected $description = 'Pièces d’identité des boutiques vérifiées : rappel 30 jours avant la fin, dossier réexaminé une fois expirée';

    public function handle(VendorVerificationService $kyb): int
    {
        $s = $kyb->checkExpiry();
        $this->info("Prévenus : {$s['warned']} · expirés : {$s['expired']}");

        return self::SUCCESS;
    }
}
