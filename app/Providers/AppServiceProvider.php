<?php

namespace App\Providers;

use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Payments\PaymentGateway;
use App\Payments\FakeGateway;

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
    }

    public function boot(): void
    {
        Schema::defaultStringLength(191);
        JsonResource::withoutWrapping();
    }
}
