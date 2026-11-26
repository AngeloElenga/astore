<?php

namespace App\Events;

use App\Models\User;
use App\Models\UserNotification;
use App\Support\Translate;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Une nouvelle notification pour une personne. */
class NotificationCreated implements ShouldBroadcastNow
{
    public function __construct(public UserNotification $notification) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('users.'.$this->notification->user_id)];
    }

    public function broadcastAs(): string
    {
        return 'notification.created';
    }

    public function broadcastWith(): array
    {
        $locale = Translate::normalize(User::whereKey($this->notification->user_id)->value('locale'));

        return [
            'id' => $this->notification->id,
            'type' => $this->notification->type,
            'title' => Translate::text($this->notification->title, $locale),
            'body' => Translate::text($this->notification->body, $locale),
            'data' => $this->notification->data,
            'createdAt' => $this->notification->created_at?->toIso8601String(),
        ];
    }
}
