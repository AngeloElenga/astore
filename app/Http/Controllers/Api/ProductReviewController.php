<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Services\ImageService;
use App\Services\Notifier;
use App\Services\PlatformSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ProductReviewController extends Controller
{
    public function index(Product $product, PlatformSettings $settings)
    {
        $features = $settings->all()['features'];
        $shop     = $product->vendor?->vendorProfile?->business_name ?? 'La boutique';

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
            'photos'    => ($features['review_photos'] ?? true) ? $r->photoUrls() : [],
            'reply'     => ($features['review_replies'] ?? true) && $r->vendor_reply
                ? ['text' => $r->vendor_reply, 'shop' => $shop, 'at' => $r->vendor_replied_at?->toIso8601String()]
                : null,
        ]));
    }

    /** Le client ajoute des photos à l'avis qu'il vient de laisser (3 au maximum par avis). */
    public function photos(Request $request, Order $order, Product $product, ImageService $images, Notifier $notifier)
    {
        abort_unless((int) $order->client_id === (int) $request->user()->id, 403);

        $request->validate([
            'photos'   => ['required', 'array', 'min:1', 'max:3'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:6144'],
        ]);

        $review = ProductReview::where('order_id', $order->id)->where('product_id', $product->id)
            ->where('user_id', $request->user()->id)->firstOrFail();

        $current = $review->photos ?? [];
        abort_if(count($current) + count($request->file('photos')) > 3, 422, 'Trois photos au maximum par avis.');

        foreach ($request->file('photos') as $file) {
            $current[] = $images->storeReviewPhoto($file, $review->id);
        }
        $review->update(['photos' => $current]);

        return response()->json(['photos' => $review->photoUrls()]);
    }
}
