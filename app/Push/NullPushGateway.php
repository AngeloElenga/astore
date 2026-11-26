<?php

namespace App\Push;

/** N'envoie rien (push désactivé). */
class NullPushGateway implements PushGateway
{
    public function send(string $token, string $title, string $body, array $data): string
    {
        return 'sent';
    }
}
