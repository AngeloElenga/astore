<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Order;
use App\Models\User;
use App\Services\ChatService;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ChatController extends Controller
{
    public function __construct(private ChatService $chat) {}

    public function index(Request $request)
    {
        return response()->json(['data' => $this->chat->listFor($request->user())->all()]);
    }

    public function unread(Request $request)
    {
        return response()->json(['count' => $this->chat->unreadCount($request->user())]);
    }

    /**
     * Ouvre (ou retrouve) la discussion avec une boutique.
     * Côté client : vendor_id. Côté boutique : order_id (on écrit au client de cette commande).
     */
    public function openShop(Request $request)
    {
        $data = $request->validate([
            'vendor_id'  => ['nullable', 'integer', 'required_without:order_id'],
            'order_id'   => ['nullable', 'integer'],
        ]);
        $user = $request->user();

        if (! empty($data['order_id'])) {
            $order = Order::findOrFail($data['order_id']);
            $shop  = $this->chat->shopOf($user);
            if ($shop === (int) $order->vendor_id) {
                $c = $this->chat->openShop($order->client, $order->vendor);
                abort_unless($this->chat->canWrite($user, $c), 403);

                return response()->json(['id' => $c->id]);
            }
            abort_unless((int) $order->client_id === (int) $user->id, 403);

            return response()->json(['id' => $this->chat->openShop($user, $order->vendor)->id]);
        }

        abort_if($this->chat->shopOf($user) === (int) $data['vendor_id'], 422, 'C’est votre propre boutique.');

        return response()->json(['id' => $this->chat->openShop($user, User::findOrFail($data['vendor_id']))->id]);
    }

    public function openDirect(Request $request)
    {
        $data = $request->validate(['user_id' => ['required', 'integer']]);

        return response()->json(['id' => $this->chat->direct($request->user(), User::findOrFail($data['user_id']))->id]);
    }

    public function teammates(Request $request)
    {
        return response()->json(['data' => $this->chat->teammates($request->user())->map(fn (User $u) => [
            'id'    => $u->id,
            'name'  => $u->name,
            'title' => $u->isAdmin() ? ($u->admin_title ?: 'Administrateur') : ($u->role->value === 'vendeur' ? 'Propriétaire' : 'Employé'),
        ])->values()]);
    }

    /** Messages (50 par page) ; ?after=id pour les nouveaux, ?before=id pour remonter. */
    public function messages(Request $request, Conversation $conversation)
    {
        $user = $request->user();
        abort_unless($this->chat->canAccess($user, $conversation), 404);

        $after  = (int) $request->query('after', 0);
        $before = (int) $request->query('before', 0);

        $messages = $conversation->messages()->with(['user', 'product.images', 'order:id,order_number'])
            ->when($after, fn ($q) => $q->where('id', '>', $after))
            ->when($before, fn ($q) => $q->where('id', '<', $before))
            ->orderByDesc('id')->limit(50)->get()->reverse()->values();

        // Le modérateur qui lit une discussion boutique ne la marque pas comme lue pour autant
        if ($this->chat->canWrite($user, $conversation)) {
            $this->chat->markRead($user, $conversation);
        }

        $conversation->loadMissing(['vendor.vendorProfile', 'client', 'lastMessage']);

        return response()->json([
            'conversation' => $this->chat->format($conversation, $user),
            'data'         => $messages->map(fn (ChatMessage $m) => $this->chat->formatMessage($m, $conversation, $user))->all(),
            'hasMore'      => ! $after && $messages->count() === 50,
        ]);
    }

    public function send(Request $request, Conversation $conversation)
    {
        $data = $request->validate([
            'body'       => ['nullable', 'string', 'max:2000'],
            'image'      => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:6144'],
            'product_id' => ['nullable', 'integer'],
            'order_id'   => ['nullable', 'integer'],
        ]);

        $message = $this->chat->send(
            $request->user(), $conversation, $data['body'] ?? null, $request->file('image'),
            isset($data['product_id']) ? (int) $data['product_id'] : null,
            isset($data['order_id']) ? (int) $data['order_id'] : null,
        );

        return response()->json($this->chat->formatMessage($message->load(['user', 'product.images', 'order']), $conversation, $request->user()), 201);
    }

    public function read(Request $request, Conversation $conversation)
    {
        abort_unless($this->chat->canWrite($request->user(), $conversation), 404);
        $this->chat->markRead($request->user(), $conversation);

        return response()->noContent();
    }

    /** Signaler une discussion boutique (insultes, arnaque, demande de payer hors AStore…). */
    public function report(Request $request, Conversation $conversation, Notifier $notifier)
    {
        $user = $request->user();
        abort_unless($conversation->type === Conversation::SHOP && $this->chat->canWrite($user, $conversation), 404);
        $data = $request->validate(['reason' => ['required', 'string', 'max:300']]);

        $conversation->update(['reported_at' => now(), 'reported_by' => $user->id, 'report_reason' => $data['reason']]);

        foreach (User::adminsWho('messages.manage') as $admin) {
            $notifier->notify($admin, 'chat.reported', 'Discussion signalée',
                ($conversation->vendor?->vendorProfile?->business_name ?? 'Boutique') . ' ↔ ' . ($conversation->client?->name ?? 'client') . ' : ' . $data['reason'],
                ['conversationId' => $conversation->id]);
        }

        return response()->json(['ok' => true]);
    }

    public function image(Request $request, ChatMessage $message)
    {
        abort_unless($message->image_path && $this->chat->canAccess($request->user(), $message->conversation), 404);
        abort_unless(Storage::disk('local')->exists($message->image_path), 404);

        return Storage::disk('local')->response($message->image_path);
    }

    // ------------------------------------------------------------------ modération (admin)

    public function reported(Request $request)
    {
        $user = $request->user();

        return response()->json(['data' => Conversation::with(['vendor.vendorProfile', 'client', 'lastMessage'])
            ->where('type', Conversation::SHOP)->whereNotNull('reported_at')->latest('reported_at')->limit(50)->get()
            ->map(fn (Conversation $c) => $this->chat->format($c, $user) + [
                'shop'         => $c->vendor?->vendorProfile?->business_name,
                'client'       => $c->client?->name,
                'reportReason' => $c->report_reason,
                'reportedAt'   => $c->reported_at?->toIso8601String(),
            ])->values()]);
    }

    public function resolve(Conversation $conversation)
    {
        $conversation->update(['reported_at' => null, 'reported_by' => null, 'report_reason' => null]);

        return response()->noContent();
    }
}
