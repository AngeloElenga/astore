<?php

namespace App\Support;

use App\Services\PlatformSettings;
use Illuminate\Support\Facades\Log;

/**
 * Diffuse un événement en temps réel, sans jamais bloquer l'action en cours :
 * si Reverb est arrêté ou désactivé, la page se mettra à jour au prochain rafraîchissement.
 */
class Realtime
{
    public static function send(object $event): void
    {
        if (in_array(config('broadcasting.default'), [null, 'null', 'log'], true)) {
            return;
        }

        if (! (app(PlatformSettings::class)->all()['features']['realtime'] ?? false)) {
            return;
        }

        try {
            broadcast($event);
        } catch (\Throwable $e) {
            Log::warning('Temps réel indisponible : ' . $e->getMessage());
        }
    }
}
