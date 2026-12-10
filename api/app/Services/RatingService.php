<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\Rating;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RatingService
{
    private const ROLES = ['client', 'vendeur', 'livreur'];

    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    /** Rôle de l'utilisateur dans cette commande. */
    public function roleIn(User $user, Order $order): ?string
    {
        return match (true) {
            (int) $user->id === (int) $order->client_id => 'client',
            (int) $user->id === (int) $order->vendor_id => 'vendeur',
            $order->driver_id !== null && (int) $user->id === (int) $order->driver_id => 'livreur',
            default => null,
        };
    }

    /** La commande est livrée et le délai pour noter n'est pas écoulé. */
    public function isOpen(Order $order): bool
    {
        if ($order->status !== OrderStatus::Livree) {
            return false;
        }

        $deliveredAt = $order->statusHistory()
            ->where('status', OrderStatus::Livree->value)
            ->latest('id')
            ->value('created_at') ?? $order->updated_at;

        $days = (int) $this->settings->all()['reviews']['window_days'];

        return Carbon::parse($deliveredAt)->addDays($days)->isFuture();
    }

    /** Qui reste à noter, et quels produits restent à commenter. */
    public function pending(User $rater, Order $order): array
    {
        $role = $this->roleIn($rater, $order);

        if ($role === null) {
            return ['open' => false, 'targets' => [], 'products' => []];
        }

        $given = Rating::where('order_id', $order->id)->where('rater_id', $rater->id)->pluck('ratee_role')->all();

        $targets = array_values(array_filter(
            array_diff(self::ROLES, [$role], $given),
            fn (string $target) => $this->userFor($order, $target) !== null
        ));

        $products = [];

        if ($role === 'client') {
            $reviewed = ProductReview::where('order_id', $order->id)->where('user_id', $rater->id)->pluck('product_id');
            $products = $order->items()->pluck('product_id')->diff($reviewed)->values()->all();
        }

        return ['open' => $this->isOpen($order), 'targets' => $targets, 'products' => $products];
    }

    /**
     * @param  array<int, array{target:string, score:int, comment?:?string}>  $ratings
     * @param  array<int, array{product_id:int, score:int, comment?:?string}>  $products
     */
    public function submit(User $rater, Order $order, array $ratings, array $products): void
    {
        $role = $this->roleIn($rater, $order);

        abort_if($role === null, 403);
        abort_unless($this->isOpen($order), 422, "Le délai pour noter cette commande est dépassé, ou la commande n'est pas livrée.");

        $errors = [];
        $rateeUsers = [];
        $scores = [];

        foreach ($ratings as $i => $item) {
            $target = $item['target'];

            if ($target === $role) {
                $errors["ratings.{$i}.target"][] = 'Vous ne pouvez pas vous noter vous-même.';

                continue;
            }

            $ratee = $this->userFor($order, $target);

            if (! $ratee) {
                $errors["ratings.{$i}.target"][] = "Aucun {$target} sur cette commande.";

                continue;
            }

            $rateeUsers[$target] = $ratee;
            $scores[$target] = (int) $item['score'];
        }

        if ($products !== [] && $role !== 'client') {
            $errors['products'][] = 'Seul le client peut donner un avis sur les produits.';
        }

        $orderProductIds = $order->items()->pluck('product_id')->all();

        foreach ($products as $i => $item) {
            if (! in_array((int) $item['product_id'], $orderProductIds, true)) {
                $errors["products.{$i}.product_id"][] = 'Ce produit ne fait pas partie de la commande.';
            }
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        try {
            DB::transaction(function () use ($rater, $order, $ratings, $products, $rateeUsers) {
                foreach ($ratings as $item) {
                    Rating::create([
                        'order_id' => $order->id,
                        'rater_id' => $rater->id,
                        'ratee_id' => $rateeUsers[$item['target']]->id,
                        'ratee_role' => $item['target'],
                        'score' => (int) $item['score'],
                        'comment' => $item['comment'] ?? null,
                    ]);
                }

                foreach ($products as $item) {
                    ProductReview::create([
                        'product_id' => (int) $item['product_id'],
                        'order_id' => $order->id,
                        'user_id' => $rater->id,
                        'score' => (int) $item['score'],
                        'comment' => $item['comment'] ?? null,
                    ]);
                }
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['ratings' => ['Vous avez déjà noté cette commande.']]);
        }

        foreach ($rateeUsers as $target => $user) {
            $this->refreshUser($user);

            if (in_array($target, ['vendeur', 'livreur'], true)) {
                $this->notifier->ratingReceived($user, $scores[$target]);
            }
        }

        foreach ($products as $item) {
            if ($product = Product::withTrashed()->find($item['product_id'])) {
                $this->refreshProduct($product);

                // La boutique est prévenue de chaque avis (et peut y répondre)
                if ($product->vendor) {
                    $this->notifier->notify(
                        $product->vendor,
                        'review.new',
                        "Nouvel avis : {$item['score']}/5",
                        '« '.Str::limit($product->name, 40).' »'
                            .(! empty($item['comment']) ? ' — '.Str::limit($item['comment'], 90) : '')
                            .((app(PlatformSettings::class)->all()['features']['review_replies'] ?? true) ? ' Vous pouvez y répondre.' : ''),
                        ['reviewProductId' => $product->id],
                    );
                }
            }
        }
    }

    /** Recalcule la moyenne d'une personne ; alerte l'admin si elle devient trop basse. */
    public function refreshUser(User $user): void
    {
        $stats = Rating::query()->toBase()
            ->where('ratee_id', $user->id)
            ->where('is_hidden', false)
            ->selectRaw('AVG(score) as average, COUNT(*) as total')
            ->first();

        $total = (int) ($stats->total ?? 0);

        $user->forceFill([
            'rating_average' => $total > 0 ? round((float) $stats->average, 2) : null,
            'rating_count' => $total,
        ])->save();

        // Livreur : la note fait partie de son niveau
        if ($user->role === UserRole::Livreur) {
            try {
                app(DriverLevelService::class)->refresh($user);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $rules = $this->settings->all()['reviews'];

        if ($total >= (int) $rules['alert_min_count']
            && (float) $user->rating_average < (float) $rules['alert_below']
            && ($user->rating_alert_at === null || $user->rating_alert_at->lt(now()->subDays(7)))) {
            $user->forceFill(['rating_alert_at' => now()])->save();
            $this->notifier->ratingAlert($user);
        }
    }

    public function refreshProduct(Product $product): void
    {
        $stats = ProductReview::query()->toBase()
            ->where('product_id', $product->id)
            ->where('is_hidden', false)
            ->selectRaw('AVG(score) as average, COUNT(*) as total')
            ->first();

        $total = (int) ($stats->total ?? 0);

        $product->forceFill([
            'rating_average' => $total > 0 ? round((float) $stats->average, 2) : null,
            'reviews_count' => $total,
        ])->save();
    }

    private function userFor(Order $order, string $target): ?User
    {
        $id = match ($target) {
            'client' => $order->client_id,
            'vendeur' => $order->vendor_id,
            'livreur' => $order->driver_id,
            default => null,
        };

        return $id ? User::find($id) : null;
    }
}
