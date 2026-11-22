<?php

namespace App\Services;

use App\Events\ChatMessageSent;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorStaff;
use App\Support\Realtime;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Discussions : client ↔ boutique, équipe admin, boutique ↔ employés, messages directs dans une même équipe.
 * Règle : on ne voit et n'écrit que là où l'on a sa place ; les coordonnées sont masquées entre client et boutique.
 */
class ChatService
{
    private array $staffCache = [];

    public function __construct(private PlatformSettings $settings, private Notifier $notifier, private ImageService $images) {}

    // ------------------------------------------------------------------ interrupteurs

    private ?array $features = null;

    private ?int $requestId = null;

    /** Mémoire valable le temps d'une requête (le contrôleur, lui, peut être réutilisé d'une requête à l'autre). */
    private function fresh(): void
    {
        $id = app()->bound('request') ? spl_object_id(app('request')) : 0;
        if ($id !== $this->requestId) {
            $this->requestId  = $id;
            $this->features   = null;
            $this->staffCache = [];
        }
    }

    public function feature(string $name): bool
    {
        $this->fresh();
        $this->features ??= $this->settings->all()['features'];

        return (bool) ($this->features[$name] ?? false);
    }

    public function typeEnabled(string $type): bool
    {
        return match ($type) {
            Conversation::SHOP         => $this->feature('chat_shop'),
            Conversation::ADMIN_GROUP  => $this->feature('chat_admin'),
            Conversation::VENDOR_GROUP => $this->feature('chat_vendor_team') && VendorStaff::enabled(),
            Conversation::DIRECT       => $this->feature('chat_admin') || ($this->feature('chat_vendor_team') && VendorStaff::enabled()),
            default => false,
        };
    }

    // ------------------------------------------------------------------ qui est qui

    public function staffOf(User $user): ?VendorStaff
    {
        $this->fresh();
        if (! array_key_exists($user->id, $this->staffCache)) {
            $this->staffCache[$user->id] = $user->role->value === 'client' ? VendorStaff::activeFor($user) : null;
        }

        return $this->staffCache[$user->id];
    }

    /** La boutique dont la personne fait partie (propriétaire ou employé), sinon null. */
    public function shopOf(User $user): ?int
    {
        if ($user->role->value === 'vendeur') {
            return $user->id;
        }

        return $this->staffOf($user)?->vendor_id;
    }

    /** Employé qui peut parler aux clients (espace boutique ou commandes). */
    private function staffTalksToClients(User $user, int $vendorId): bool
    {
        $staff = $this->staffOf($user);

        return $staff && (int) $staff->vendor_id === $vendorId && ($staff->can('shop') || $staff->can('orders'));
    }

    public function isShopSide(User $user, Conversation $c): bool
    {
        return $c->vendor_id && ((int) $user->id === (int) $c->vendor_id || $this->staffTalksToClients($user, (int) $c->vendor_id));
    }

    /** Lecture autorisée ? (l'admin chargé des messages peut lire une discussion boutique pour la modérer) */
    public function canAccess(User $user, Conversation $c): bool
    {
        if (! $this->typeEnabled($c->type)) {
            return false;
        }

        return match ($c->type) {
            Conversation::SHOP => (int) $c->client_id === (int) $user->id || $this->isShopSide($user, $c)
                || ($user->isAdmin() && $user->adminCan('messages.manage')),
            Conversation::ADMIN_GROUP  => $user->isAdmin(),
            Conversation::VENDOR_GROUP => $this->shopOf($user) === (int) $c->vendor_id,
            Conversation::DIRECT       => $c->participants()->where('user_id', $user->id)->exists() && $this->stillTeammates($c),
            default => false,
        };
    }

    public function canWrite(User $user, Conversation $c): bool
    {
        if (! $this->canAccess($user, $c)) {
            return false;
        }

        // L'admin modérateur lit, mais n'écrit pas à la place du client ou de la boutique
        return $c->type !== Conversation::SHOP || (int) $c->client_id === (int) $user->id || $this->isShopSide($user, $c);
    }

    /** Un message direct n'a de sens que tant que les deux personnes sont dans la même équipe. */
    private function stillTeammates(Conversation $c): bool
    {
        $users = User::whereIn('id', $c->participants()->pluck('user_id'))->get();

        return $users->count() === 2 && $this->sameTeam($users[0], $users[1]);
    }

    public function sameTeam(User $a, User $b): bool
    {
        if ($a->id === $b->id) {
            return false;
        }
        if ($a->isAdmin() && $b->isAdmin()) {
            return $this->feature('chat_admin');
        }
        $shopA = $this->shopOf($a);

        return $shopA !== null && $shopA === $this->shopOf($b) && $this->feature('chat_vendor_team');
    }

    /** Personnes qui reçoivent les messages d'une discussion. */
    public function members(Conversation $c): Collection
    {
        $staffUsers = fn (int $vendorId, bool $clientFacing) => User::whereIn('id',
            VendorStaff::active()->where('vendor_id', $vendorId)
                ->when($clientFacing, fn ($q) => $q->whereIn('role', ['manager', 'preparer']))
                ->pluck('user_id'))->where('is_active', true)->get();

        return (match ($c->type) {
            Conversation::SHOP => collect([$c->client, $c->vendor])->filter()
                ->merge(VendorStaff::enabled() ? $staffUsers((int) $c->vendor_id, true) : collect()),
            Conversation::ADMIN_GROUP  => User::where('role', 'admin')->where('is_active', true)->get(),
            Conversation::VENDOR_GROUP => collect([$c->vendor])->filter()->merge($staffUsers((int) $c->vendor_id, false)),
            Conversation::DIRECT       => User::whereIn('id', $c->participants()->pluck('user_id'))->get(),
            default => collect(),
        })->unique('id')->values();
    }

    // ------------------------------------------------------------------ ouvrir une discussion

    public function openShop(User $client, User $vendor): Conversation
    {
        abort_unless($this->feature('chat_shop'), 404);
        abort_if((int) $client->id === (int) $vendor->id, 422, 'Vous ne pouvez pas vous écrire à vous-même.');
        abort_unless($vendor->role->value === 'vendeur' && $vendor->vendorProfile?->is_validated, 404, 'Boutique introuvable.');

        return Conversation::firstOrCreate(['type' => Conversation::SHOP, 'vendor_id' => $vendor->id, 'client_id' => $client->id]);
    }

    public function adminGroup(): Conversation
    {
        return Conversation::firstOrCreate(['type' => Conversation::ADMIN_GROUP, 'vendor_id' => null, 'client_id' => null]);
    }

    public function vendorGroup(int $vendorId): Conversation
    {
        return Conversation::firstOrCreate(['type' => Conversation::VENDOR_GROUP, 'vendor_id' => $vendorId, 'client_id' => null]);
    }

    public function direct(User $a, User $b): Conversation
    {
        abort_unless($this->sameTeam($a, $b), 403, 'Vous ne pouvez écrire directement qu’aux membres de votre équipe.');

        $ids = [min($a->id, $b->id), max($a->id, $b->id)];

        return DB::transaction(function () use ($ids, $a) {
            $c = Conversation::firstOrCreate(['direct_key' => implode('-', $ids)], [
                'type' => Conversation::DIRECT, 'vendor_id' => $a->isAdmin() ? null : $this->shopOf($a),
            ]);
            foreach ($ids as $id) {
                ConversationParticipant::firstOrCreate(['conversation_id' => $c->id, 'user_id' => $id]);
            }

            return $c;
        });
    }

    /** Membres de l'équipe à qui l'on peut écrire directement. */
    public function teammates(User $user): Collection
    {
        if ($user->isAdmin()) {
            return $this->feature('chat_admin')
                ? User::where('role', 'admin')->where('is_active', true)->where('id', '!=', $user->id)->orderBy('name')->get()
                : collect();
        }

        $shop = $this->shopOf($user);
        if (! $shop || ! $this->typeEnabled(Conversation::VENDOR_GROUP)) {
            return collect();
        }

        return User::whereIn('id', VendorStaff::active()->where('vendor_id', $shop)->pluck('user_id')->push($shop))
            ->where('is_active', true)->where('id', '!=', $user->id)->orderBy('name')->get();
    }

    // ------------------------------------------------------------------ messages

    public function send(User $sender, Conversation $c, ?string $body, ?UploadedFile $image = null, ?int $productId = null, ?int $orderId = null): ChatMessage
    {
        abort_unless($this->canWrite($sender, $c), 403, 'Vous ne pouvez pas écrire dans cette discussion.');

        $body = trim((string) $body);
        abort_if($body === '' && ! $image && ! $productId, 422, 'Message vide.');

        // Le produit ou la commande cité doit concerner cette boutique (et ce client)
        if ($productId) {
            abort_unless($c->vendor_id && Product::withTrashed()->whereKey($productId)->where('vendor_id', $c->vendor_id)->exists(), 422, 'Produit introuvable dans cette boutique.');
        }
        if ($orderId) {
            abort_unless($c->type === Conversation::SHOP && Order::whereKey($orderId)->where('vendor_id', $c->vendor_id)->where('client_id', $c->client_id)->exists(), 422, 'Commande introuvable.');
        }

        $masked = false;
        if ($c->type === Conversation::SHOP && $body !== '' && $this->feature('chat_mask_contacts')) {
            [$body, $masked] = $this->maskContacts($body);
        }

        $message = DB::transaction(function () use ($sender, $c, $body, $image, $productId, $orderId, $masked) {
            $message = $c->messages()->create([
                'user_id'    => $sender->id,
                'side'       => $c->type === Conversation::SHOP ? ((int) $c->client_id === (int) $sender->id ? 'client' : 'shop') : null,
                'body'       => $body !== '' ? $body : null,
                'product_id' => $productId,
                'order_id'   => $orderId,
                'masked'     => $masked,
            ]);

            if ($image) {
                $message->update(['image_path' => $this->images->storePrivate($image, "chat/{$c->id}")]);
            }

            $c->update(['last_message_at' => now()]);
            $this->markRead($sender, $c);

            return $message;
        });

        $recipients = $this->members($c)->reject(fn (User $u) => (int) $u->id === (int) $sender->id);

        Realtime::send(new ChatMessageSent($c->id, $message->id, $recipients->pluck('id')->all()));
        $this->notifyRecipients($c, $message, $sender, $recipients);

        return $message;
    }

    /** Une notification (push + son) au plus toutes les 10 minutes par discussion et par personne. */
    private function notifyRecipients(Conversation $c, ChatMessage $m, User $sender, Collection $recipients): void
    {
        foreach ($recipients as $user) {
            if (! Cache::add("chat-notified:{$user->id}:{$c->id}", 1, now()->addMinutes(10))) {
                continue;
            }

            $from = match (true) {
                $c->type === Conversation::SHOP && $m->side === 'shop' => $c->vendor?->vendorProfile?->business_name ?? 'La boutique',
                $c->type === Conversation::SHOP                         => Str::before((string) $sender->name, ' ') . ' (client)',
                default                                                  => $sender->name,
            };
            $where = match ($c->type) {
                Conversation::ADMIN_GROUP  => ' · Équipe AStore',
                Conversation::VENDOR_GROUP => ' · Équipe de la boutique',
                default                    => '',
            };

            $this->notifier->notify(
                $user,
                'chat.message',
                "Message de {$from}{$where}",
                $m->body ? Str::limit($m->body, 120) : ($m->image_path ? '📷 Photo' : 'Produit partagé'),
                ['conversationId' => $c->id],
            );
        }
    }

    /** Numéros de téléphone, e-mails et liens WhatsApp retirés : les échanges et paiements restent sur AStore. */
    public function maskContacts(string $text): array
    {
        $patterns = [
            '/(?:\+|00)?(?:\d[\s.\-()]?){8,}\d/u',                  // numéros (8 chiffres et plus, même espacés)
            '/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/iu',          // e-mails
            '/\b(?:wa\.me|chat\.whatsapp\.com|t\.me)\/\S+/iu',     // liens WhatsApp / Telegram
        ];
        $clean = preg_replace($patterns, '[coordonnées masquées]', $text);

        return [$clean, $clean !== $text];
    }

    public function markRead(User $user, Conversation $c): void
    {
        ConversationParticipant::updateOrCreate(['conversation_id' => $c->id, 'user_id' => $user->id], [
            'last_read_message_id' => (int) $c->messages()->max('id'),
            'last_read_at'         => now(),
        ]);
    }

    // ------------------------------------------------------------------ listes

    /** Discussions de la personne, la plus récente d'abord. */
    public function listFor(User $user): Collection
    {
        $shop     = $this->shopOf($user);
        $isOwner  = $user->role->value === 'vendeur';
        $talks    = $shop && ($isOwner || $this->staffTalksToClients($user, $shop));

        // Les salons d'équipe existent dès qu'ils ont un sens
        if ($user->isAdmin() && $this->typeEnabled(Conversation::ADMIN_GROUP)) {
            $this->adminGroup();
        }
        if ($shop && $this->typeEnabled(Conversation::VENDOR_GROUP) && VendorStaff::active()->where('vendor_id', $shop)->exists()) {
            $this->vendorGroup($shop);
        }

        $conversations = Conversation::query()
            ->with(['vendor.vendorProfile', 'client', 'lastMessage.user'])
            ->where(function ($q) use ($user, $shop, $talks) {
                if ($this->typeEnabled(Conversation::SHOP)) {
                    $q->orWhere(fn ($x) => $x->where('type', Conversation::SHOP)->where('client_id', $user->id)->whereNotNull('last_message_at'));
                    if ($talks) {
                        $q->orWhere(fn ($x) => $x->where('type', Conversation::SHOP)->where('vendor_id', $shop)->whereNotNull('last_message_at'));
                    }
                }
                if ($user->isAdmin() && $this->typeEnabled(Conversation::ADMIN_GROUP)) {
                    $q->orWhere('type', Conversation::ADMIN_GROUP);
                }
                if ($shop && $this->typeEnabled(Conversation::VENDOR_GROUP)) {
                    $q->orWhere(fn ($x) => $x->where('type', Conversation::VENDOR_GROUP)->where('vendor_id', $shop));
                }
                if ($this->typeEnabled(Conversation::DIRECT)) {
                    $q->orWhere(fn ($x) => $x->where('type', Conversation::DIRECT)->whereNotNull('last_message_at')
                        ->whereHas('participants', fn ($p) => $p->where('user_id', $user->id)));
                }
            })
            ->orderByRaw('last_message_at IS NULL')->orderByDesc('last_message_at')
            ->limit(100)->get()
            ->filter(fn (Conversation $c) => $c->type !== Conversation::DIRECT || $this->stillTeammates($c))
            ->values();

        $unread = $this->unreadByConversation($user, $conversations->pluck('id')->all());

        return $conversations->map(fn (Conversation $c) => $this->format($c, $user, $unread[$c->id] ?? 0));
    }

    public function unreadCount(User $user): int
    {
        return (int) $this->listFor($user)->filter(fn ($c) => $c['unread'] > 0)->count();
    }

    /** @return array<int, int> */
    private function unreadByConversation(User $user, array $ids): array
    {
        if (! $ids) {
            return [];
        }

        return ChatMessage::query()->toBase()
            ->leftJoin('conversation_participants as p', fn ($j) => $j->on('p.conversation_id', '=', 'chat_messages.conversation_id')->where('p.user_id', '=', $user->id))
            ->whereIn('chat_messages.conversation_id', $ids)
            ->where(fn ($q) => $q->whereNull('chat_messages.user_id')->orWhere('chat_messages.user_id', '!=', $user->id))
            ->where(fn ($q) => $q->whereNull('p.id')->orWhereColumn('chat_messages.id', '>', 'p.last_read_message_id'))
            ->selectRaw('chat_messages.conversation_id as cid, COUNT(*) as n')
            ->groupBy('chat_messages.conversation_id')
            ->pluck('n', 'cid')->map(fn ($n) => (int) $n)->all();
    }

    // ------------------------------------------------------------------ présentation

    private function avatar(?User $user): ?string
    {
        $path = $user?->avatar;
        if (! $path) {
            return null;
        }

        return str_starts_with($path, 'http') ? $path : \Illuminate\Support\Facades\Storage::disk('public')->url($path);
    }

    public function format(Conversation $c, User $viewer, int $unread = 0): array
    {
        $shopName = $c->vendor?->vendorProfile?->business_name ?? 'Boutique';
        $shopSide = $c->type === Conversation::SHOP && $this->isShopSide($viewer, $c);

        [$title, $subtitle, $avatar] = match ($c->type) {
            Conversation::SHOP => $shopSide || ((int) $c->client_id !== (int) $viewer->id)
                ? [$c->client?->name ?? 'Client', $shopSide ? 'Client' : "Client de {$shopName}", $this->avatar($c->client)]
                : [$shopName, 'Boutique', $c->vendor?->vendorProfile?->logoUrl()],
            Conversation::ADMIN_GROUP  => ['Équipe AStore', 'Tous les administrateurs', null],
            Conversation::VENDOR_GROUP => ["Équipe {$shopName}", 'Vous et vos employés', $c->vendor?->vendorProfile?->logoUrl()],
            default => (function () use ($c, $viewer) {
                $other = User::whereIn('id', $c->participants()->pluck('user_id'))->where('id', '!=', $viewer->id)->first();

                return [$other?->name ?? 'Membre', $other?->isAdmin() ? ($other->admin_title ?: 'Administrateur') : 'Équipe de la boutique', $this->avatar($other)];
            })(),
        };

        $last = $c->lastMessage;

        return [
            'id'          => $c->id,
            'type'        => $c->type,
            'title'       => $title,
            'subtitle'    => $subtitle,
            'avatar'      => $avatar,
            'unread'      => $unread,
            'canWrite'    => $this->canWrite($viewer, $c),
            'vendorId'    => $c->vendor_id,
            'reported'    => $c->reported_at !== null,
            'lastMessage' => $last ? [
                'preview'   => $last->body ? Str::limit($last->body, 70) : ($last->image_path ? '📷 Photo' : 'Produit partagé'),
                'mine'      => (int) $last->user_id === (int) $viewer->id,
                'createdAt' => $last->created_at?->toIso8601String(),
            ] : null,
            'lastMessageAt' => $c->last_message_at?->toIso8601String(),
        ];
    }

    public function formatMessage(ChatMessage $m, Conversation $c, User $viewer): array
    {
        $shopName  = $c->vendor?->vendorProfile?->business_name ?? 'La boutique';
        $viewerShop = $c->type === Conversation::SHOP && $this->isShopSide($viewer, $c);

        $sender = match (true) {
            $c->type === Conversation::SHOP && $m->side === 'shop' && ! $viewerShop => $shopName,
            $c->type === Conversation::SHOP && $m->side === 'client'               => Str::before((string) $m->user?->name, ' ') ?: 'Client',
            default                                                                 => $m->user?->name ?? 'Compte supprimé',
        };

        $product = $m->product;

        return [
            'id'        => $m->id,
            'mine'      => (int) $m->user_id === (int) $viewer->id,
            'side'      => $m->side,
            'sender'    => $sender,
            'senderAvatar' => $c->type === Conversation::SHOP && $m->side === 'shop' && ! $viewerShop ? $c->vendor?->vendorProfile?->logoUrl() : $this->avatar($m->user),
            'body'      => $m->body,
            'masked'    => $m->masked,
            'image'     => $m->image_path ? "/chat/messages/{$m->id}/image" : null,
            'product'   => $product ? [
                'id' => $product->id, 'name' => $product->name, 'price' => (float) $product->price,
                'currency' => $product->currency?->value ?? $product->currency, 'image' => $product->images->first()?->thumb_url,
            ] : null,
            'order'     => $m->order_id ? ['id' => $m->order_id, 'number' => $m->order?->order_number] : null,
            'createdAt' => $m->created_at?->toIso8601String(),
        ];
    }
}
