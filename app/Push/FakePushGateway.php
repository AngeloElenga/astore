<?php

namespace App\Push;

use Illuminate\Support\Facades\Log;

class FakePushGateway implements PushGateway
{
    public function send(string $token, string $title, string $body, array $data): string
    {
        Log::info('[Push simulé]', compact('token', 'title', 'body', 'data'));

        return 'sent';
    }
}
