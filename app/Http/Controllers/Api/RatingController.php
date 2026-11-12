<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreRatingsRequest;
use App\Models\Order;
use App\Models\Rating;
use App\Services\RatingService;
use Illuminate\Http\Request;

class RatingController extends Controller
{
    /** Ce que j'ai déjà noté, et ce qu'il me reste à noter. */
    public function show(Request $request, Order $order, RatingService $ratings)
    {
        $user = $request->user();
        $role = $ratings->roleIn($user, $order);

        abort_if($role === null, 403);

        return response()->json([
            'role'    => $role,
            'given'   => Rating::where('order_id', $order->id)->where('rater_id', $user->id)->get()
                ->map(fn (Rating $r) => ['target' => $r->ratee_role, 'score' => $r->score, 'comment' => $r->comment]),
            'pending' => $ratings->pending($user, $order),
        ]);
    }

    public function store(StoreRatingsRequest $request, Order $order, RatingService $ratings)
    {
        $ratings->submit(
            $request->user(),
            $order,
            $request->validated('ratings', []),
            $request->validated('products', []),
        );

        return response()->json(['pending' => $ratings->pending($request->user(), $order)], 201);
    }
}