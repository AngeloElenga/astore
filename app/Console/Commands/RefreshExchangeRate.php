<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\ExchangeRate;
use App\Models\User;
use App\Services\ExchangeRateService;
use App\Services\Notifier;
use App\Services\PlatformSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Taux USD → FC :
 *  - en mode « auto », récupère le taux du marché et l'enregistre s'il est plausible ;
 *  - dans tous les cas, prévient l'équipe quand le taux devient périmé (les paiements entre devises seraient bloqués).
 */
class RefreshExchangeRate extends Command
{
    protected $signature = 'fx:refresh {--force : Récupère le taux même en mode manuel}';

    protected $description = 'Met à jour le taux de change (mode automatique) et alerte si le taux est périmé';

    public function handle(PlatformSettings $settings, ExchangeRateService $fx, Notifier $notifier): int
    {
        $rules = $settings->all()['fx'];

        if (($rules['source'] ?? 'manual') === 'auto' || $this->option('force')) {
            $this->fetch($rules, $fx, $notifier);
        }

        $current = $fx->current();
        $stale   = ! $current || $current->created_at->lt(now()->subHours((int) $rules['max_age_hours']));

        if ($stale && Cache::add('fx_stale_alert', true, now()->addHours(12))) {
            $this->admins($notifier, 'fx.stale', 'Taux de change à mettre à jour',
                $current
                    ? "Le taux (1 USD = {$current->rate} FC) date du {$current->created_at->timezone('Africa/Kinshasa')->format('d/m à H:i')}. Les paiements dans l'autre devise sont bloqués jusqu'à sa mise à jour."
                    : "Aucun taux n'est défini : les paiements dans l'autre devise sont impossibles.");
            $this->warn('Taux périmé : équipe prévenue.');
        }

        return self::SUCCESS;
    }

    private function fetch(array $rules, ExchangeRateService $fx, Notifier $notifier): void
    {
        try {
            $response = Http::timeout(15)->acceptJson()->get($rules['auto_url']);
            $rate     = (float) ($response->json('rates.CDF') ?? 0);
        } catch (\Throwable $e) {
            Log::warning('Taux automatique indisponible', ['error' => $e->getMessage()]);
            $this->error('Service de taux injoignable.');
            return;
        }

        // Garde-fous : un taux absurde ou un saut brutal n'est jamais appliqué sans l'équipe
        if ($rate < 500 || $rate > 20000) {
            Log::warning('Taux automatique invraisemblable', ['rate' => $rate]);
            $this->error("Taux reçu invraisemblable ({$rate}).");
            return;
        }

        $previous = $fx->current();
        $change   = $previous ? abs($rate / (float) $previous->rate - 1) * 100 : 0;

        if ($previous && $change > (float) $rules['auto_max_change_percent']) {
            if (Cache::add('fx_jump_alert', true, now()->addHours(12))) {
                $this->admins($notifier, 'fx.jump', 'Taux de change : forte variation',
                    'Le taux du marché (1 USD = ' . number_format($rate, 0, ',', ' ') . " FC) s'écarte de " . round($change) . " % du taux actuel ({$previous->rate}). Il n'a pas été appliqué : vérifiez et saisissez-le vous-même si c'est correct.");
            }
            $this->warn('Variation trop forte : taux non appliqué.');
            return;
        }

        // Une ligne par relevé : l'historique montre quand le taux a été vérifié pour la dernière fois
        ExchangeRate::create(['rate' => round($rate, 2), 'source' => 'auto']);

        Cache::forget('fx_stale_alert');
        $this->info("Taux appliqué : 1 USD = {$rate} FC");
    }

    private function admins(Notifier $notifier, string $type, string $title, string $body): void
    {
        foreach (User::adminsWho('fx.manage') as $admin) {
            $notifier->notify($admin, $type, $title, $body);
        }
    }
}
