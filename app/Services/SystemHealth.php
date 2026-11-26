<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Enums\PayoutStatus;
use App\Models\Payment;
use App\Models\Payout;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Sentry\Laravel\Integration;

/**
 * Contrôle de l'état de la plateforme avant et après la mise en ligne.
 * Utilisé par « php artisan astore:preflight » et la page Admin → Santé du système.
 * Chaque contrôle : ok (vert), warn (à surveiller), fail (bloquant pour la production).
 */
class SystemHealth
{
    /** @return array<int, array{group: string, key: string, label: string, status: 'ok'|'warn'|'fail', detail: string}> */
    public function checks(): array
    {
        $prod = app()->isProduction();
        $c = [];
        $add = function (string $group, string $key, string $label, string $status, string $detail) use (&$c) {
            $c[] = compact('group', 'key', 'label', 'status', 'detail');
        };

        // --- Application
        $add('Application', 'env', 'Mode production', $prod ? 'ok' : 'warn', 'APP_ENV='.app()->environment());
        $add('Application', 'debug', 'Mode débogage coupé', config('app.debug') ? ($prod ? 'fail' : 'warn') : 'ok',
            config('app.debug') ? 'APP_DEBUG=true affiche le code et les secrets en cas d’erreur' : 'APP_DEBUG=false');
        $add('Application', 'key', 'Clé de chiffrement', config('app.key') ? 'ok' : 'fail', config('app.key') ? 'Présente' : 'Lancez php artisan key:generate');
        $url = (string) config('app.url');
        $add('Application', 'https', 'Adresse en https', str_starts_with($url, 'https://') ? 'ok' : ($prod ? 'fail' : 'warn'), $url ?: 'APP_URL vide');
        $add('Application', 'storage_link', 'Images publiques reliées', is_link(public_path('storage')) || is_dir(public_path('storage')) ? 'ok' : 'fail',
            'php artisan storage:link');
        $add('Application', 'config_cache', 'Configuration en cache', app()->configurationIsCached() ? 'ok' : ($prod ? 'warn' : 'ok'),
            app()->configurationIsCached() ? 'Oui' : 'php artisan optimize (après chaque mise à jour)');

        // --- Base de données
        try {
            DB::select('select 1');
            $add('Base de données', 'db', 'Connexion', 'ok', config('database.default'));
        } catch (\Throwable $e) {
            $add('Base de données', 'db', 'Connexion', 'fail', $e->getMessage());
        }

        // --- Argent
        $gateway = (string) config('payment.gateway');
        $add('Paiements', 'gateway', 'Fournisseur mobile money', $gateway === 'fake' ? ($prod ? 'fail' : 'warn') : 'ok',
            $gateway === 'fake' ? 'Simulé : aucun vrai paiement' : $gateway);
        if ($gateway === 'pawapay') {
            $add('Paiements', 'pawapay_token', 'Clé pawaPay', config('payment.pawapay.token') ? 'ok' : 'fail', config('payment.pawapay.token') ? 'Présente' : 'PAWAPAY_TOKEN vide');
            $sandbox = (bool) config('payment.pawapay.sandbox');
            $add('Paiements', 'pawapay_mode', 'pawaPay en mode réel', $sandbox ? ($prod ? 'fail' : 'warn') : 'ok', $sandbox ? 'Bac à sable (argent fictif)' : 'Production');
        }
        $stuck = Payment::where('status', PaymentStatus::Pending->value)->where('created_at', '<=', now()->subMinutes(30))->count();
        $add('Paiements', 'stuck_payments', 'Paiements bloqués', $stuck ? 'warn' : 'ok', $stuck ? "{$stuck} en attente depuis plus de 30 min" : 'Aucun');
        $review = Payment::where('status', PaymentStatus::Review->value)->count();
        $add('Paiements', 'review', 'Paiements à examiner', $review ? 'warn' : 'ok', $review ? "{$review} (succès tardif ou montant différent)" : 'Aucun');
        $failedRefunds = Payout::where('type', 'refund')->where('status', PayoutStatus::Failed->value)->count();
        $add('Paiements', 'refunds', 'Remboursements échoués', $failedRefunds ? 'warn' : 'ok', $failedRefunds ? "{$failedRefunds} à relancer" : 'Aucun');

        // --- Messages
        $sms = (string) config('services.sms.driver');
        $add('Messages', 'sms', 'SMS', $sms === 'fake' ? ($prod ? 'fail' : 'warn') : 'ok', $sms === 'fake' ? 'Simulé (journal)' : $sms);
        $wa = (string) config('whatsapp.driver');
        $add('Messages', 'whatsapp', 'WhatsApp', $wa === 'cloud' ? 'ok' : ($wa === 'off' ? 'warn' : ($prod ? 'fail' : 'warn')), $wa ?: 'non configuré');
        $mail = (string) config('mail.default');
        $add('Messages', 'mail', 'E-mails', in_array($mail, ['log', 'array'], true) ? ($prod ? 'fail' : 'warn') : 'ok', $mail);
        $push = (string) config('services.fcm.driver');
        $add('Messages', 'push', 'Notifications push', $push === 'fcm' ? 'ok' : 'warn', $push ?: 'fake');

        // --- Fonctionnement
        $beat = cache('scheduler:heartbeat');
        $add('Fonctionnement', 'scheduler', 'Tâches automatiques', $beat ? 'ok' : 'fail',
            $beat ? 'Dernier passage : '.$beat : 'Le planificateur ne tourne pas (paiements expirés, retraits, sauvegardes…)');
        $queue = (string) config('queue.default');
        if ($queue === 'database') {
            $waiting = DB::table('jobs')->where('created_at', '<=', now()->subMinutes(10)->getTimestamp())->count();
            $add('Fonctionnement', 'queue', 'File d’attente', $waiting ? 'fail' : 'ok', $waiting ? "{$waiting} tâches en retard : lancez php artisan queue:work" : 'À jour');
        } else {
            $add('Fonctionnement', 'queue', 'File d’attente', $queue === 'sync' ? 'warn' : 'ok', $queue);
        }
        $failedJobs = DB::table('failed_jobs')->count();
        $add('Fonctionnement', 'failed_jobs', 'Tâches en échec', $failedJobs ? 'warn' : 'ok', $failedJobs ? "{$failedJobs} (php artisan queue:failed)" : 'Aucune');
        $broadcast = (string) config('broadcasting.default');
        $add('Fonctionnement', 'realtime', 'Temps réel', $broadcast === 'reverb' ? 'ok' : 'warn', $broadcast === 'reverb' ? 'Reverb' : "{$broadcast} (les écrans se rafraîchissent seuls, plus lentement)");
        $add('Fonctionnement', 'cache', 'Cache', in_array(config('cache.default'), ['array'], true) ? 'fail' : 'ok', (string) config('cache.default'));

        // --- Sauvegardes et suivi
        $last = cache('backup:last_success');
        $fresh = $last && now()->diffInHours(Carbon::parse($last)) < 30;
        $add('Sécurité', 'backup', 'Sauvegarde récente', $fresh ? 'ok' : ($prod ? 'fail' : 'warn'), $last ? 'Dernière : '.$last : 'Aucune : php artisan backup:run');
        $add('Sécurité', 'backup_offsite', 'Copie hors du serveur', config('astore.backup.disk') ? 'ok' : 'warn', config('astore.backup.disk') ?: 'BACKUP_DISK vide : la sauvegarde reste sur le même disque');
        $add('Sécurité', 'admin_2fa', 'Double vérification admin', config('astore.security.admin_2fa_required') ? 'ok' : ($prod ? 'fail' : 'warn'), config('astore.security.admin_2fa_required') ? 'Obligatoire' : 'Désactivée');
        $sentry = class_exists(Integration::class) && config('sentry.dsn');
        $add('Sécurité', 'sentry', 'Suivi des erreurs (Sentry)', $sentry ? 'ok' : 'warn', $sentry ? 'Actif' : 'Non installé : erreurs seulement dans storage/logs');
        $logSize = File::exists($log = storage_path('logs/laravel.log')) ? File::size($log) : 0;
        $add('Sécurité', 'log_size', 'Taille du journal', $logSize > 200 * 1024 * 1024 ? 'warn' : 'ok', round($logSize / 1048576, 1).' Mo'.($logSize > 200 * 1024 * 1024 ? ' : passez LOG_STACK=daily' : ''));

        return $c;
    }

    public function summary(array $checks): array
    {
        return [
            'ok' => count(array_filter($checks, fn ($c) => $c['status'] === 'ok')),
            'warn' => count(array_filter($checks, fn ($c) => $c['status'] === 'warn')),
            'fail' => count(array_filter($checks, fn ($c) => $c['status'] === 'fail')),
        ];
    }
}
