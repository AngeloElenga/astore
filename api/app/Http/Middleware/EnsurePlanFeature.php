<?php

namespace App\Http\Middleware;

use App\Services\SubscriptionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** plan:feature — la fonctionnalité doit être incluse dans la formule d'abonnement de la boutique. */
class EnsurePlanFeature
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function handle(Request $request, Closure $next, string $feature): Response
    {
        $user = $request->user();   // employé : c'est déjà le compte de la boutique (vendor.staff)

        if ($user) {
            $this->subscriptions->assertAllows((int) $user->id, $feature);
        }

        return $next($request);
    }
}
