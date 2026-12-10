<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('payments:expire')->everyMinute()->withoutOverlapping();
Schedule::command('payouts:process')->everyMinute()->withoutOverlapping();
Schedule::command('offers:expire')->everyFifteenMinutes()->withoutOverlapping();
Schedule::command('kyb:expiry')->dailyAt('07:40');   // pièces d'identité des boutiques vérifiées
Schedule::command('delivery-passes:expire')->hourly()->withoutOverlapping();   // abonnements livraison des clients
Schedule::command('pickups:expire')->hourly()->withoutOverlapping();   // retraits en boutique non récupérés
Schedule::command('subscriptions:renew')->hourly()->withoutOverlapping();   // abonnements des boutiques : rappels, renouvellement, retour au Gratuit
Schedule::command('group-buys:expire')->everyFiveMinutes()->withoutOverlapping();      // achats groupés incomplets : remboursement
Schedule::command('deliveries:release-groups')->everyFiveMinutes()->withoutOverlapping(); // livraison groupée bloquée par une boutique lente
Schedule::command('payments:reconcile')->everyFiveMinutes()->withoutOverlapping();   // rappels perdus du fournisseur
Schedule::command('whatsapp:send')->everyMinute()->withoutOverlapping();
Schedule::command('astore:prune')->dailyAt('03:10');
Schedule::command('backup:run')->dailyAt('02:30')->withoutOverlapping();            // base chaque nuit
Schedule::command('backup:run --files')->weeklyOn(0, '03:40')->withoutOverlapping(); // + images chaque dimanche
Schedule::call(fn () => cache()->put('scheduler:heartbeat', now()->toIso8601String(), now()->addMinutes(10)))->everyMinute()->name('heartbeat');
Schedule::command('reports:vendor-sales')->dailyAt('07:00');
Schedule::command('fx:refresh')->cron('5 */6 * * *')->withoutOverlapping();   // taux automatique (si activé) + alerte si périmé

/*
php artisan schedule:run
*/

/*
(Pendant tes tests, laisse tourner php artisan schedule:work
dans un terminal, ou lance php artisan payments:expire à la main.)
*/
