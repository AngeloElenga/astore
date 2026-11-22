<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** perm:orders.view,orders.manage — l'une des permissions suffit. */
class EnsureAdminPermission
{
    public function handle(Request $request, Closure $next, string ...$permissions)
    {
        $user = $request->user();

        foreach ($permissions as $permission) {
            if ($user?->adminCan($permission)) {
                return $next($request);
            }
        }

        return response()->json([
            'code'    => 'permission_denied',
            'message' => 'Votre rôle dans l’équipe ne permet pas cette action. Demandez au Super Admin.',
        ], 403);
    }
}
