<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductReview;
use Illuminate\Support\Str;

class ProductReviewController extends Controller
{
    public function index(Product $product)
    {
        $reviews = ProductReview::with('user:id,name')
            ->where('product_id', $product->id)
            ->where('is_hidden', false)
            ->latest('id')
            ->paginate(10);

        return response()->json($reviews->through(fn (ProductReview $r) => [
            'id'        => $r->id,
            'score'     => $r->score,
            'comment'   => $r->comment,
            'author'    => Str::before($r->user->name, ' '),   // prénom seulement
            'createdAt' => $r->created_at->toIso8601String(),
        ]));
    }
}