<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Services\ExpressAccountService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Commander sans compte : 1) code envoyé au numéro, 2) code + nom → connecté, on passe à l'adresse. */
class ExpressCheckoutController extends Controller
{
    public function request(Request $request, ExpressAccountService $express)
    {
        $data = $request->validate([
            'phone'   => ['required', 'string', 'max:20'],
            'channel' => ['nullable', Rule::in(['whatsapp', 'sms'])],
        ]);

        $express->send($data['phone'], $data['channel'] ?? null);

        return response()->json(['sent' => true]);
    }

    public function confirm(Request $request, ExpressAccountService $express)
    {
        $data = $request->validate([
            'phone'           => ['required', 'string', 'max:20'],
            'code'            => ['required', 'digits:6'],
            'name'            => ['required', 'string', 'min:2', 'max:120'],
            'accept_terms'    => ['accepted'],
            'accept_whatsapp' => ['sometimes', 'boolean'],
            'referral_code'   => ['nullable', 'string', 'max:12'],
        ], ['accept_terms.accepted' => 'Acceptez les conditions d’utilisation pour commander.']);

        $result = $express->confirm($data['phone'], $data['code'], $data['name'], $request->boolean('accept_whatsapp'), $request->ip(), $data['referral_code'] ?? null);

        return response()->json([
            'user'    => new UserResource($result['user']),
            'token'   => $result['user']->createToken('auth_token')->plainTextToken,
            'created' => $result['created'],
        ], $result['created'] ? 201 : 200);
    }
}
