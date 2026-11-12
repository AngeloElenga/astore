<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PhoneVerificationService;
use App\Support\Phone;
use Illuminate\Http\Request;

class PhoneVerificationController extends Controller
{
    public function send(Request $request, PhoneVerificationService $service)
    {
        $service->send($request->user());

        return response()->json(['sent' => true]);
    }

    public function verify(Request $request, PhoneVerificationService $service)
    {
        $data = $request->validate(['code' => ['required', 'digits:6']]);

        $service->verify($request->user(), $data['code']);

        return response()->json(['phoneVerified' => true]);
    }

    /** Changer de numéro : il redevient « non vérifié ». */
    public function update(Request $request)
    {
        $data = $request->validate(['phone' => ['required', 'regex:/^\+?[0-9\s\-]{7,20}$/']]);

        $request->user()->forceFill([
            'phone'             => Phone::normalize($data['phone']),
            'phone_verified_at' => null,
        ])->save();

        return response()->json(['phoneVerified' => false]);
    }
}