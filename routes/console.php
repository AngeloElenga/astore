<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('payments:expire')->everyMinute()->withoutOverlapping();
Schedule::command('payouts:process')->everyMinute()->withoutOverlapping();
Schedule::command('whatsapp:send')->everyMinute()->withoutOverlapping();
Schedule::command('astore:prune')->dailyAt('03:10');
Schedule::command('reports:vendor-sales')->dailyAt('07:00');


/* 
php artisan schedule:run
*/

/* 
(Pendant tes tests, laisse tourner php artisan schedule:work 
dans un terminal, ou lance php artisan payments:expire à la main.)
*/
