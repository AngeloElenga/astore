<?php

namespace App\Providers;

use App\Payments\FakeGateway;
use App\Payments\PawaPayGateway;
use App\Payments\PaymentGateway;
use App\Push\FakePushGateway;
use App\Push\FcmPushGateway;
use App\Push\NullPushGateway;
use App\Push\PushGateway;
use App\Sms\FakeSmsGateway;
use App\Sms\SmsGateway;
use App\Sms\TwilioSmsGateway;
use App\Whatsapp\CloudWhatsAppGateway;
use App\Whatsapp\FakeWhatsAppGateway;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PaymentGateway::class, function () {
            $name = config('payment.gateway');

            // Sécurité : la passerelle simulée ne doit JAMAIS tourner en production
            if ($name === 'fake' && app()->isProduction()) {
                throw new \RuntimeException('La passerelle de paiement simulée est interdite en production.');
            }

            return match ($name) {
                'fake' => new FakeGateway,
                'pawapay' => new PawaPayGateway,
                default => throw new \RuntimeException("Passerelle de paiement inconnue : {$name}"),
            };
        });

        $this->app->bind(WhatsAppGateway::class, function () {
            $driver = config('whatsapp.driver');

            // Sécurité : le mode simulé ne doit jamais tourner en production
            if ($driver === 'fake' && app()->isProduction()) {
                throw new \RuntimeException('WhatsApp simulé interdit en production : utilisez « cloud » ou « off ».');
            }

            return $driver === 'cloud' ? new CloudWhatsAppGateway : new FakeWhatsAppGateway;
        });

        $this->app->bind(PushGateway::class, function () {
            return match (config('services.fcm.driver')) {
                'fcm' => new FcmPushGateway,
                'off' => new NullPushGateway,
                default => app()->isProduction()
                    ? tap(new NullPushGateway, fn () => Log::warning('Push simulé en production : PUSH_DRIVER doit valoir fcm ou off.'))
                    : new FakePushGateway,
            };
        });

        $this->app->bind(SmsGateway::class, function () {
            $driver = config('services.sms.driver');

            if ($driver === 'fake' && app()->isProduction()) {
                throw new \RuntimeException('SMS simulé interdit en production : configurez un fournisseur.');
            }

            return match ($driver) {
                'fake' => new FakeSmsGateway,
                'twilio' => new TwilioSmsGateway,
                default => throw new \RuntimeException("Fournisseur SMS inconnu : {$driver}"),
            };
        });
    }

    public function boot(): void
    {
        Schema::defaultStringLength(191);

        // @t('Texte en français') : traduit dans la langue du message ($lang), pour les e-mails
        Blade::directive('t', fn (string $expression) => "<?php echo e(\\App\\Support\\Translate::text({$expression}, \$lang ?? null)); ?>");

        // Certificats des sites sécurisés (Google, Apple, WhatsApp, paiement…).
        // Sous Windows, PHP n'en a pas par défaut : erreur « cURL error 60: SSL certificate problem ».
        $bundle = config('services.ca_bundle');
        if ($bundle && is_file($path = (str_starts_with($bundle, '/') || preg_match('/^[A-Za-z]:/', $bundle) ? $bundle : base_path($bundle)))) {
            Http::globalOptions(['verify' => $path]);
        }
        JsonResource::withoutWrapping();

        // Limite générale de l'API : par compte ; sans compte, par adresse IP (plus large : en RDC,
        // beaucoup d'abonnés mobiles partagent la même adresse IP de l'opérateur)
        RateLimiter::for('api', function (Request $request) {
            $user = $request->user('sanctum');

            // Appels du serveur Next.js lui-même (rendu des pages, sans visiteur identifiable) : pas de limite
            if (! $request->headers->has('X-Forwarded-For') && in_array($request->ip(), ['127.0.0.1', '::1'], true)) {
                return Limit::none();
            }

            return $user
                ? Limit::perMinute((int) config('astore.security.api_per_minute', 240))->by('u'.$user->id)
                : Limit::perMinute((int) config('astore.security.api_guest_per_minute', 600))->by('ip'.$request->ip());
        });
    }
}
