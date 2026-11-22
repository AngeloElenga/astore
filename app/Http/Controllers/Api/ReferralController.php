<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReferralService;
use Illuminate\Http\Request;

class ReferralController extends Controller
{
    public function show(Request $request, ReferralService $referrals)
    {
        return response()->json($referrals->summary($request->user()));
    }

    /** Bons personnels à proposer au moment de payer. */
    public function vouchers(Request $request, ReferralService $referrals)
    {
        return response()->json(['data' => $referrals->enabled() ? $referrals->vouchers($request->user()) : []]);
    }
}
