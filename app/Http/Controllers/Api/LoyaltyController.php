<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\LoyaltyService;
use Illuminate\Http\Request;

/** Points de fidélité du client. */
class LoyaltyController extends Controller
{
    public function __construct(private LoyaltyService $loyalty) {}

    public function show(Request $request)
    {
        return response()->json($this->loyalty->summary($request->user()));
    }

    public function redeem(Request $request)
    {
        $data = $request->validate(['points' => ['required', 'integer', 'min:1', 'max:10000000']]);
        $promo = $this->loyalty->redeem($request->user(), (int) $data['points']);

        return response()->json([
            'voucher' => ['code' => $promo->code, 'amounts' => $promo->amounts, 'minAmounts' => $promo->min_amounts, 'endsAt' => $promo->ends_at?->toIso8601String()],
        ] + $this->loyalty->summary($request->user()), 201);
    }
}
