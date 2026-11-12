<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProductReview;
use App\Models\Rating;
use App\Services\RatingService;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request)
    {
        $items = Rating::with(['rater:id,name', 'ratee:id,name'])
            ->when($request->query('ratee_id'), fn ($q, $v) => $q->where('ratee_id', $v))
            ->when($request->query('max_score'), fn ($q, $v) => $q->where('score', '<=', (int) $v))
            ->when($request->has('hidden'), fn ($q) => $q->where('is_hidden', $request->boolean('hidden')))
            ->latest('id')
            ->paginate(20);

        return response()->json($items->through(fn (Rating $r) => [
            'id'        => $r->id,
            'orderId'   => $r->order_id,
            'rater'     => $r->rater?->name,
            'ratee'     => $r->ratee?->name,
            'role'      => $r->ratee_role,
            'score'     => $r->score,
            'comment'   => $r->comment,
            'hidden'    => $r->is_hidden,
            'createdAt' => $r->created_at->toIso8601String(),
        ]));
    }

    public function updateRating(Request $request, Rating $rating, RatingService $ratings)
    {
        $data = $request->validate(['hidden' => ['required', 'boolean']]);

        $rating->update(['is_hidden' => $data['hidden']]);
        $ratings->refreshUser($rating->ratee);

        return response()->json(['hidden' => $rating->is_hidden]);
    }

    public function updateProductReview(Request $request, ProductReview $review, RatingService $ratings)
    {
        $data = $request->validate(['hidden' => ['required', 'boolean']]);

        $review->update(['is_hidden' => $data['hidden']]);
        $ratings->refreshProduct($review->product);

        return response()->json(['hidden' => $review->is_hidden]);
    }
}