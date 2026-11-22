<?php

namespace App\Events;

use App\Models\UserNotification;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Une nouvelle notification pour une personne. */
class NotificationCreated implements ShouldBroadcastNow
{
    public function __construct(public UserNotification $notification) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('users.' . $this->notification->user_id)];
    }

    public function broadcastAs(): string
    {
        return 'notification.created';
    }

    public function broadcastWith(): array
    {
        return [
            'id'        => $this->notification->id,
            'type'      => $this->notification->type,
            'title'     => $this->notification->title,
            'body'      => $this->notification->body,
            'data'      => $this->notification->data,
            'createdAt' => $this->notification->created_at?->toIso8601String(),
        ];
    }
}
