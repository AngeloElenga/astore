<?php

namespace Tests\Support;

use App\Push\PushGateway;

class RecordingPushGateway implements PushGateway
{
    public array $sent = [];

    public array $invalidTokens = [];

    public function send(string $token, string $title, string $body, array $data): string
    {
        if (in_array($token, $this->invalidTokens, true)) {
            return 'invalid';
        }

        $this->sent[] = compact('token', 'title', 'body', 'data');

        return 'sent';
    }
}
