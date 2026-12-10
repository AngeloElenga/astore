<?php

namespace App\Services;

use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\GroupBuy;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Achat groupé entre amis : prix de gros quand le groupe est complet.
 *
 * 1. Un client ouvre un groupe (ou en rejoint un avec le lien) et paie d'avance au prix de groupe.
 * 2. Sa commande reste en attente : le vendeur ne la voit pas encore.
 * 3. Dès que le nombre de participants payés est atteint, toutes les commandes partent chez le vendeur.
 * 4. Délai dépassé : les commandes sont annulées, le stock est remis et chacun est remboursé.
 */
class GroupBuyService
{
    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['group_buy'] ?? false);
    }

    /** Pendant la commande : ouvre un groupe (« new ») ou retrouve celui du lien partagé. */
    public function forCheckout(User $client, Product $product, ?ProductVariant $variant, string $ref, int $quantity): GroupBuy
    {
        $fail = fn (string $message) => throw ValidationException::withMessages(['items' => [$message]]);

        if (! $this->enabled()) {
            $fail("L'achat groupé n'est pas disponible pour le moment.");
        }

        $rules = $this->settings->all()['group_buy'];
        if ($quantity > (int) $rules['max_quantity']) {
            $fail('En achat groupé, chaque participant prend au plus '.(int) $rules['max_quantity'].' article(s).');
        }

        if (strtolower($ref) === 'new') {
            if (! $product->offersGroupBuy() || ! app(SubscriptionService::class)->allows((int) $product->vendor_id, 'group_buy')) {
                $fail("« {$product->name} » n'est pas proposé en achat groupé.");
            }

            $hours = (int) ($product->group_hours ?: $rules['default_hours']);
            $hours = max(1, min($hours, (int) $rules['max_hours']));

            return GroupBuy::create([
                'code' => $this->newCode(),
                'product_id' => $product->id,
                'variant_id' => $variant?->id,
                'vendor_id' => $product->vendor_id,
                'leader_id' => $client->id,
                'unit_price' => $product->group_price,
                'currency' => $product->currency,
                'target' => (int) $product->group_size,
                'status' => GroupBuy::OPEN,
                'expires_at' => now()->addHours($hours),
            ]);
        }

        $group = GroupBuy::where('code', strtoupper($ref))->lockForUpdate()->first();

        if (! $group || ! $group->isOpen()) {
            $fail('Ce groupe est terminé ou n\'existe plus. Vous pouvez en ouvrir un nouveau depuis la fiche du produit.');
        }
        if ((int) $group->product_id !== (int) $product->id || (int) ($group->variant_id ?? 0) !== (int) ($variant?->id ?? 0)) {
            $fail('Ce lien de groupe concerne un autre article.');
        }

        $already = $group->orders()->where('client_id', $client->id)
            ->where('status', '!=', OrderStatus::Annulee->value)
            ->where('payment_status', '!=', OrderPaymentStatus::Unpaid->value)
            ->exists();
        if ($already) {
            $fail('Vous faites déjà partie de ce groupe : partagez le lien pour le compléter.');
        }

        return $group;
    }

    /** Le paiement d'un participant est arrivé. */
    public function paid(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $group = GroupBuy::whereKey($order->group_buy_id)->lockForUpdate()->first();
            if (! $group) {
                return;
            }

            // Groupe déjà complet : ce participant en profite aussi, sa commande part tout de suite
            if ($group->status === GroupBuy::COMPLETED) {
                $this->release($order->fresh());

                return;
            }

            // Paiement arrivé trop tard : la commande est annulée et remboursée
            if (! $group->isOpen()) {
                app(OrderWorkflow::class)->transition($order->fresh(), OrderStatus::Annulee, null, null, 'Achat groupé terminé');

                return;
            }

            $joined = $group->paidOrders()->count();

            if ($joined >= $group->target) {
                $this->complete($group);

                return;
            }

            $left = $group->target - $joined;
            $this->notifier->notify($order->client, 'group.joined', "Vous êtes dans le groupe ({$joined}/{$group->target})",
                "Paiement reçu. Il manque {$left} participant(s) pour débloquer le prix de groupe : partagez le lien avant {$this->time($group)}. "
                    .'Si le groupe n\'est pas complet à temps, vous êtes remboursé.',
                ['groupBuyCode' => $group->code]);

            if ((int) $group->leader_id !== (int) $order->client_id && $group->leader) {
                $this->notifier->notify($group->leader, 'group.progress', "Votre groupe avance ({$joined}/{$group->target})",
                    Str::before((string) $order->client?->name, ' ')." a rejoint le groupe. Encore {$left} participant(s).",
                    ['groupBuyCode' => $group->code]);
            }
        });
    }

    /** Assez de participants : toutes les commandes partent chez le vendeur. */
    public function complete(GroupBuy $group): void
    {
        $group->forceFill(['status' => GroupBuy::COMPLETED, 'completed_at' => now()])->save();

        $orders = $group->paidOrders()->with(['client', 'vendor'])->get();
        foreach ($orders as $order) {
            $this->release($order);
            $this->notifier->notify($order->client, 'group.completed', 'Groupe complet 🎉',
                "Le prix de groupe est débloqué. Votre commande {$order->order_number} est envoyée au vendeur : nous vous prévenons dès qu'il l'accepte.",
                ['orderId' => $order->id, 'orderNumber' => $order->order_number, 'groupBuyCode' => $group->code]);
        }
    }

    /** Délais dépassés : groupe incomplet, commandes annulées et remboursées. */
    public function expire(): int
    {
        $count = 0;

        GroupBuy::where('status', GroupBuy::OPEN)->where('expires_at', '<', now())->orderBy('id')->limit(200)->get()
            ->each(function (GroupBuy $group) use (&$count) {
                DB::transaction(function () use ($group, &$count) {
                    $group = GroupBuy::whereKey($group->id)->lockForUpdate()->first();
                    if (! $group || $group->status !== GroupBuy::OPEN) {
                        return;
                    }
                    $group->forceFill(['status' => GroupBuy::EXPIRED])->save();
                    $count++;

                    // Le stock est remis et l'argent rendu (les commandes non payées expirent avec leur panier)
                    foreach ($group->paidOrders()->get() as $order) {
                        app(OrderWorkflow::class)->transition($order, OrderStatus::Annulee, null, null, 'Achat groupé non complété à temps');
                    }
                });
            });

        return $count;
    }

    private function release(Order $order): void
    {
        if (! $order->group_hold) {
            return;
        }
        $order->forceFill(['group_hold' => false])->save();
        $this->notifier->newOrder($order->load('vendor'));
    }

    private function newCode(): string
    {
        do {
            $code = strtoupper(Str::random(8));
        } while (preg_match('/[^A-Z0-9]/', $code) || GroupBuy::where('code', $code)->exists());

        return $code;
    }

    private function time(GroupBuy $group): string
    {
        $at = $group->expires_at->timezone('Africa/Kinshasa');

        return ($at->isToday() ? "aujourd'hui" : 'le '.$at->format('d/m')).' à '.$at->format('H\hi');
    }
}
