<?php

use App\Http\Middleware\EnsureAdminPermission;
use App\Http\Middleware\EnsureAdminTwoFactor;
use App\Http\Middleware\EnsureFeatureEnabled;
use App\Http\Middleware\EnsurePhoneVerified;
use App\Http\Middleware\EnsurePlanFeature;
use App\Http\Middleware\EnsureProfileValidated;
use App\Http\Middleware\EnsureTermsAccepted;
use App\Http\Middleware\RecordAudit;
use App\Http\Middleware\ResolveVendorStaff;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Sentry\Laravel\Integration;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    // Temps réel : autorisation des canaux sur /api/broadcasting/auth, avec le token de l'utilisateur
    ->withBroadcasting(__DIR__.'/../routes/channels.php', ['prefix' => 'api', 'middleware' => ['api', 'auth:sanctum']])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => RoleMiddleware::class,
            'validated' => EnsureProfileValidated::class,
            'phone' => EnsurePhoneVerified::class,
            'terms' => EnsureTermsAccepted::class,
            'admin.2fa' => EnsureAdminTwoFactor::class,
            'feature' => EnsureFeatureEnabled::class,
            'perm' => EnsureAdminPermission::class,
            'audit' => RecordAudit::class,
            'vendor.staff' => ResolveVendorStaff::class,
            'plan' => EnsurePlanFeature::class,
        ]);

        // Serveurs intermédiaires de confiance (Next.js, Nginx, Cloudflare…) : TRUSTED_PROXIES=ip1,ip2 dans .env
        $middleware->trustProxies(at: array_values(array_filter(array_map('trim', explode(',', (string) env('TRUSTED_PROXIES', '127.0.0.1,::1'))))));

        // Limite générale par personne (ou par adresse IP), en plus des limites de chaque route sensible
        $middleware->throttleApi('api');
        $middleware->api(append: [SecurityHeaders::class, SetLocale::class]);

    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Suivi des erreurs en production (si le paquet sentry/sentry-laravel est installé et SENTRY_LARAVEL_DSN renseigné)
        if (class_exists(Integration::class)) {
            Integration::handles($exceptions);
        }

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
