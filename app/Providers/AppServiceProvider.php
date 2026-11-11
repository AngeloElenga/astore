<?php

namespace App\Providers;

use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Payments\PaymentGateway;
use App\Payments\FakeGateway;
use App\Whatsapp\WhatsAppGateway;
use App\Whatsapp\FakeWhatsAppGateway;
use App\Whatsapp\CloudWhatsAppGateway;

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
                'fake'  => new FakeGateway(),
                default => throw new \RuntimeException("Passerelle de paiement inconnue : {$name}"),
            };
        });

        $this->app->bind(WhatsAppGateway::class, function () {
            $driver = config('whatsapp.driver');

            // Sécurité : le mode simulé ne doit jamais tourner en production
            if ($driver === 'fake' && app()->isProduction()) {
                throw new \RuntimeException('WhatsApp simulé interdit en production : utilisez « cloud » ou « off ».');
            }

            return $driver === 'cloud' ? new CloudWhatsAppGateway() : new FakeWhatsAppGateway();
        });
    }

    public function boot(): void
    {
        Schema::defaultStringLength(191);
        JsonResource::withoutWrapping();
    }
}
