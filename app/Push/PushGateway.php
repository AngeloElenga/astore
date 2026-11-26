<?php

namespace App\Push;

interface PushGateway
{
    /** @return 'sent'|'invalid'|'failed'  « invalid » : le jeton n'existe plus, il faut le supprimer */
    public function send(string $token, string $title, string $body, array $data): string;
}
