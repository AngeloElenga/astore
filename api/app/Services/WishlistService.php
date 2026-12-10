<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Address;
use App\Models\Order;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Listes d'envies à partager (mariage, anniversaire, naissance). Les proches ouvrent le lien, choisissent un
 * article et l'offrent : il est marqué « offert » pour éviter les doublons. Livraison au choix de
 * l'organisateur : chez lui (son adresse reste cachée aux autres) ou chez la personne qui offre.
 */
class WishlistService
{
    public const MAX_ITEMS = 100;

    public function __construct(
        private PlatformSettings $settings,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['wishlists'] ?? false);
    }

    public function newCode(): string
    {
        do {
            $code = Str::upper(Str::random(8));
        } while (Wishlist::where('code', $code)->exists());

        return $code;
    }

    /**
     * Pendant la commande : les articles offerts d'une liste (une seule liste par commande).
     * Renvoie la liste et, si l'organisateur reçoit les cadeaux chez lui, son adresse.
     *
     * @return array{0: ?Wishlist, 1: ?Address}
     */
    public function forCheckout(User $buyer, Collection $wanted): array
    {
        $ids = $wanted->pluck('wishlist_item_id')->filter()->unique()->values();
        if ($ids->isEmpty()) {
            return [null, null];
        }

        $fail = fn (string $m) => throw ValidationException::withMessages(['items' => [$m]]);
        if (! $this->enabled()) {
            $fail('Les listes d’envies ne sont pas disponibles pour le moment.');
        }
        if ($ids->count() !== $wanted->count()) {
            $fail('Un cadeau se commande à part : retirez vos autres articles du panier.');
        }

        $items = WishlistItem::with('wishlist.user', 'wishlist.address')->whereIn('id', $ids)->lockForUpdate()->get()->keyBy('id');
        $lists = $items->pluck('wishlist_id')->unique();
        if ($items->count() !== $ids->count() || $lists->count() !== 1) {
            $fail('Les cadeaux doivent venir d’une même liste.');
        }

        $list = $items->first()->wishlist;
        if (! $list->is_open) {
            $fail('Cette liste est fermée par son organisateur.');
        }

        foreach ($wanted as $w) {
            $item = $items->get($w['wishlist_item_id']);
            if ((int) $item->product_id !== (int) $w['product_id'] || (int) ($item->variant_id ?? 0) !== (int) ($w['variant_id'] ?? 0)) {
                $fail('Cet article ne correspond plus à la liste : rouvrez le lien de la liste.');
            }
            $left = $item->quantity - $item->taken();
            if ($left <= 0) {
                $fail('Cet article a déjà été offert par quelqu’un d’autre. Choisissez-en un autre dans la liste.');
            }
            if ($w['quantity'] > $left) {
                $fail("Il ne reste que {$left} exemplaire(s) à offrir pour cet article.");
            }
        }

        if ($list->delivery_mode === 'owner') {
            $address = $list->address;
            if (! $address || $address->latitude === null) {
                $fail("L'organisateur n'a pas encore indiqué d'adresse de livraison valable.");
            }

            return [$list, $address];
        }

        return [$list, null];
    }

    /** Cadeau commandé (payé, ou à payer à la livraison) : l'organisateur est prévenu, avec son code s'il reçoit chez lui. */
    public function giftPlaced(Order $order): void
    {
        $order->loadMissing(['client', 'items']);
        $item = WishlistItem::with('wishlist.user')->find($order->items->pluck('wishlist_item_id')->filter()->first());
        $owner = $item?->wishlist?->user;
        if (! $owner || (int) $owner->id === (int) $order->client_id) {
            return;
        }

        $from = Str::before((string) $order->client?->name, ' ');
        $names = $order->items->map(fn ($i) => "{$i->quantity}× {$i->product_name}")->implode(', ');
        $toOwner = $order->gift_for_user_id !== null;

        $this->notifier->notify($owner, 'wishlist.gift', "{$from} vous offre un cadeau 🎁",
            "Sur votre liste « {$item->wishlist->title} » : {$names}."
                .($toOwner ? " Il sera livré chez vous. Votre code de livraison : {$order->delivery_code} (à donner au livreur après avoir reçu le colis)." : ''),
            ['wishlistCode' => $item->wishlist->code]);
    }

    public function toApi(Wishlist $list, ?User $viewer = null): array
    {
        $owner = $viewer && (int) $viewer->id === (int) $list->user_id;
        $list->loadMissing(['items.product.images', 'items.product.vendor.vendorProfile', 'items.variant', 'user', 'address']);

        $data = [
            'code' => $list->code,
            'title' => $list->title,
            'occasion' => $list->occasion,
            'occasionLabel' => Wishlist::OCCASIONS[$list->occasion] ?? $list->occasion,
            'eventDate' => $list->event_date?->toDateString(),
            'message' => $list->message,
            'deliveryMode' => $list->delivery_mode,
            'isOpen' => $list->is_open,
            'ownerName' => Str::before((string) $list->user?->name, ' '),
            'isOwner' => $owner,
            // L'adresse reste cachée : les invités ne voient que la commune
            'deliveryArea' => $list->delivery_mode === 'owner' ? ($list->address?->commune ?? $list->address?->city) : null,
            'items' => $list->items->map(function (WishlistItem $i) use ($owner) {
                $taken = $i->taken();
                $p = $i->product;

                return [
                    'id' => $i->id,
                    'quantity' => $i->quantity,
                    'taken' => min($taken, $i->quantity),
                    'remaining' => max(0, $i->quantity - $taken),
                    'note' => $i->note,
                    'variant' => $i->variant ? ['id' => $i->variant->id, 'label' => $i->variant->label()] : null,
                    'givers' => $owner ? $i->orderItems()->whereHas('order', fn ($q) => $q->where('status', '!=', OrderStatus::Annulee->value))
                        ->with('order.client:id,name')->get()->map(fn ($oi) => Str::before((string) $oi->order?->client?->name, ' '))->filter()->unique()->values()->all() : null,
                    'product' => $p ? [
                        'id' => $p->id,
                        'name' => $p->name,
                        'price' => (float) ($i->variant ? $i->variant->currentPrice() : $p->currentPrice()),
                        'currency' => $p->currency->value,
                        'image' => $p->images->sortBy('position')->first()?->thumb_url,
                        'shop' => $p->vendor?->vendorProfile?->business_name,
                        'available' => $p->is_active && ! $p->blocked_at && ! $p->trashed() && ($i->variant ? $i->variant->stock : $p->stock) > 0,
                    ] : null,
                ];
            })->values()->all(),
        ];

        // Réservé à l'organisateur : l'identifiant de gestion et l'adresse ne partent pas vers les invités
        return $owner ? ['id' => $list->id, 'addressId' => $list->address_id] + $data : $data;
    }
}
