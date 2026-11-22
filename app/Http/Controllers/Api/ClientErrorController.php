<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/** Erreurs d'affichage remontées par le site (pages qui plantent chez les utilisateurs). */
class ClientErrorController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:500'],
            'digest'  => ['nullable', 'string', 'max:100'],
            'stack'   => ['nullable', 'string', 'max:3000'],
            'url'     => ['nullable', 'string', 'max:500'],
            'where'   => ['nullable', 'string', 'max:20'],
        ]);

        Log::channel(config('logging.default'))->error('[Site] ' . $data['message'], $data + [
            'user_id' => $request->user('sanctum')?->id,
            'agent'   => substr((string) $request->userAgent(), 0, 200),
        ]);

        return response()->noContent();
    }
}
