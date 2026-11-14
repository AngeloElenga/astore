<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Services\EmailNotifier;
use App\Services\StatsService;
use Illuminate\Console\Command;

class SendVendorSalesReports extends Command
{
    protected $signature = 'reports:vendor-sales {--days=7}';

    protected $description = 'Envoie aux vendeurs leur rapport de ventes par email';

    public function handle(StatsService $stats, EmailNotifier $emails): int
    {
        $from = today()->subDays(max(1, (int) $this->option('days')));
        $to   = now();
        $sent = 0;

        User::query()
            ->where('role', UserRole::Vendeur->value)
            ->where('is_active', true)
            ->whereNotNull('email_verified_at')
            ->whereHas('vendorProfile', fn ($p) => $p->where('is_validated', true))
            ->with('vendorProfile')
            ->chunkById(100, function ($vendors) use ($stats, $emails, $from, $to, &$sent) {
                foreach ($vendors as $vendor) {
                    $report = $stats->vendor($vendor, $from, $to);

                    if ($report['orders']['total'] === 0) {
                        continue;   // rien à signaler cette semaine
                    }

                    $emails->salesReport($vendor, $report, $from, $to);
                    $sent++;
                }
            });

        $this->info("{$sent} rapport(s) envoyé(s).");

        return self::SUCCESS;
    }
}