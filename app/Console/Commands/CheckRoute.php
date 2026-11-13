<?php

namespace App\Console\Commands;

use App\Routing\GoogleRoutesProvider;
use App\Services\PlatformSettings;
use App\Services\RoutingService;
use Illuminate\Console\Command;

class CheckRoute extends Command
{
    protected $signature = 'routing:check {--from= : latitude,longitude du départ} {--to= : latitude,longitude de l\'arrivée}';

    protected $description = "Compare l'estimation simple et Google sur un trajet (test terrain)";

    public function handle(RoutingService $routing, GoogleRoutesProvider $google, PlatformSettings $settings): int
    {
        $from = array_map('floatval', explode(',', (string) $this->option('from')));
        $to   = array_map('floatval', explode(',', (string) $this->option('to')));

        if (count($from) !== 2 || count($to) !== 2) {
            $this->error('Exemple : php artisan routing:check --from=-4.3217,15.3069 --to=-4.3667,15.35');

            return self::FAILURE;
        }

        $simple = $routing->fallback($from[0], $from[1], $to[0], $to[1]);
        $real   = $google->route($from[0], $from[1], $to[0], $to[1], $settings->all()['routing']);

        $this->table(['Source', 'Distance (km)', 'Durée (min)', 'Trafic'], [
            ['Estimation simple', $simple->distanceKm, $simple->minutes, '-'],
            ['Google', $real?->distanceKm ?? 'indisponible', $real?->minutes ?? '-', $real?->level ?? '-'],
        ]);

        return self::SUCCESS;
    }
}