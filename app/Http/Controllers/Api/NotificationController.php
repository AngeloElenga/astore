<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $items = UserNotification::where('user_id', $request->user()->id)
            ->when($request->boolean('unread'), fn ($q) => $q->whereNull('read_at'))
            ->latest('id')
            ->paginate(20);

        return response()->json($items->through(fn (UserNotification $n) => $this->format($n)));
    }

    /** Le frontend interroge cette route toutes les 30 secondes pour la pastille de la cloche. */
    public function unreadCount(Request $request)
    {
        return response()->json([
            'count' => UserNotification::where('user_id', $request->user()->id)->whereNull('read_at')->count(),
        ]);
    }

    public function markRead(Request $request, UserNotification $notification)
    {
        abort_unless((int) $notification->user_id === (int) $request->user()->id, 403);

        $notification->update(['read_at' => $notification->read_at ?? now()]);

        return response()->json($this->format($notification));
    }

    public function markAllRead(Request $request)
    {
        UserNotification::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->noContent();
    }

    /** L'utilisateur active ou coupe les messages WhatsApp. */
    public function settings(Request $request)
    {
        $data = $request->validate(['whatsapp' => ['required', 'boolean']]);
        $user = $request->user();

        $user->forceFill([
            'whatsapp_opt_in_at' => $data['whatsapp'] ? ($user->whatsapp_opt_in_at ?? now()) : null,
        ])->save();

        return response()->json(['whatsapp' => $user->whatsapp_opt_in_at !== null]);
    }

    private function format(UserNotification $n): array
    {
        return [
            'id'        => $n->id,
            'type'      => $n->type,
            'title'     => $n->title,
            'body'      => $n->body,
            'data'      => $n->data,
            'read'      => $n->read_at !== null,
            'createdAt' => $n->created_at->toIso8601String(),
        ];
    }
}