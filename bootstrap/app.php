<?php

use \App\Http\Middleware\EnsureFeatureEnabled;
use \App\Http\Middleware\EnsurePhoneVerified;
use App\Http\Middleware\EnsureAdminTwoFactor;
use App\Http\Middleware\EnsureProfileValidated;
use App\Http\Middleware\EnsureTermsAccepted;
use App\Http\Middleware\RoleMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role'      => RoleMiddleware::class,
            'validated' => EnsureProfileValidated::class,
            'phone' => EnsurePhoneVerified::class,
            'terms' => EnsureTermsAccepted::class,
            'admin.2fa' => EnsureAdminTwoFactor::class,
            'feature' => EnsureFeatureEnabled::class,
        ]);

        $middleware->trustProxies(at: ['127.0.0.1', '::1']);   // en production : l'adresse du serveur Next.js
    
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();


   