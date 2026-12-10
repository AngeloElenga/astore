<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class ProductReview extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_hidden' => 'boolean', 'photos' => 'array', 'vendor_replied_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    /** Photos prêtes pour l'affichage : [{url, thumb}] */
    public function photoUrls(): array
    {
        $disk = Storage::disk('public');

        return array_map(fn (array $p) => ['url' => $disk->url($p['path']), 'thumb' => $disk->url($p['thumb'] ?? $p['path'])], $this->photos ?? []);
    }
}
