<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Http\Controllers\Controller;
use App\Models\ProductReview;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Avis laissés sur les produits de la boutique, et réponses publiques de la boutique. */
class ReviewController extends Controller
{
    public function index(Request $request)
    {
        $vendorId = $request->user()->id;
        $filter   = $request->query('filter');   // unanswered | low | null

        $query = ProductReview::query()
            ->with(['user:id,name', 'product:id,name,vendor_id', 'product.images'])
            ->whereHas('product', fn ($q) => $q->withTrashed()->where('vendor_id', $vendorId))
            ->where('is_hidden', false)
            ->when($filter === 'unanswered', fn ($q) => $q->whereNull('vendor_reply'))
            ->when($filter === 'low', fn ($q) => $q->where('score', '<=', 3))
            ->latest('id');

        $base = ProductReview::whereHas('product', fn ($q) => $q->withTrashed()->where('vendor_id', $vendorId))->where('is_hidden', false);

        return response()->json([
            'summary' => [
                'total'      => (clone $base)->count(),
                'unanswered' => (clone $base)->whereNull('vendor_reply')->count(),
                'average'    => round((float) (clone $base)->avg('score'), 1),
            ],
        ] + $query->paginate(15)->through(fn (ProductReview $r) => [
            'id'        => $r->id,
            'score'     => $r->score,
            'comment'   => $r->comment,
            'author'    => Str::before((string) $r->user?->name, ' '),
            'createdAt' => $r->created_at->toIso8601String(),
            'photos'    => $r->photoUrls(),
            'product'   => ['id' => $r->product_id, 'name' => $r->product?->name, 'image' => $r->product?->images->first()?->thumb_url],
            'reply'     => $r->vendor_reply,
            'repliedAt' => $r->vendor_replied_at?->toIso8601String(),
        ])->toArray());
    }

    public function reply(Request $request, ProductReview $review, Notifier $notifier)
    {
        abort_unless((int) $review->product()->value('vendor_id') === (int) $request->user()->id, 404);

        $data = $request->validate(['reply' => ['nullable', 'string', 'max:1000']]);
        $text = trim((string) ($data['reply'] ?? ''));
        $first = $review->vendor_reply === null;

        $review->update(['vendor_reply' => $text ?: null, 'vendor_replied_at' => $text ? now() : null]);

        if ($text && $first && $review->user) {
            $shop = $request->user()->vendorProfile?->business_name ?? 'La boutique';
            $notifier->notify(
                $review->user,
                'review.reply',
                "{$shop} a répondu à votre avis",
                Str::limit($text, 140),
                ['productId' => $review->product_id],
            );
        }

        return response()->json(['reply' => $review->vendor_reply, 'repliedAt' => $review->vendor_replied_at?->toIso8601String()]);
    }
}
