<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Nouveau message : chaque destinataire est prévenu sur son canal personnel, la page recharge la discussion. */
class ChatMessageSent implements ShouldBroadcastNow
{
    /** @param int[] $recipientIds */
    public function __construct(public int $conversationId, public int $messageId, public array $recipientIds) {}

    public function broadcastOn(): array
    {
        return array_map(fn (int $id) => new PrivateChannel("users.{$id}"), $this->recipientIds);
    }

    public function broadcastAs(): string
    {
        return 'chat.message';
    }

    public function broadcastWith(): array
    {
        return ['conversationId' => $this->conversationId, 'messageId' => $this->messageId];
    }
}
