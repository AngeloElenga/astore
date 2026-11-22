<?php

namespace App\Console\Commands;

use App\Services\SystemHealth;
use Illuminate\Console\Command;

/** À lancer sur le serveur avant d'ouvrir au public : tout doit être vert ou jaune, rien de rouge. */
class Preflight extends Command
{
    protected $signature = 'astore:preflight';

    protected $description = 'Vérifie que la plateforme est prête pour la production';

    public function handle(SystemHealth $health): int
    {
        $checks = $health->checks();
        $group = null;

        foreach ($checks as $c) {
            if ($c['group'] !== $group) {
                $this->newLine();
                $this->line('<options=bold>' . ($group = $c['group']) . '</>');
            }
            $icon = ['ok' => '<fg=green>✔</>', 'warn' => '<fg=yellow>!</>', 'fail' => '<fg=red>✘</>'][$c['status']];
            $this->line("  {$icon} {$c['label']} — {$c['detail']}");
        }

        $s = $health->summary($checks);
        $this->newLine();
        $this->line("Résultat : {$s['ok']} OK · {$s['warn']} à surveiller · {$s['fail']} bloquant(s)");

        return $s['fail'] ? self::FAILURE : self::SUCCESS;
    }
}
