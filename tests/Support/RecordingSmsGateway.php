<?php

namespace Tests\Support;

use App\Sms\SmsGateway;

class RecordingSmsGateway implements SmsGateway
{
    public array $messages = [];

    public function send(string $to, string $message): array
    {
        $this->messages[] = compact('to', 'message');

        return ['id' => 'sms-' . count($this->messages), 'status' => 'sent', 'error' => null];
    }

    public function lastCode(): string
    {
        preg_match('/\b(\d{6})\b/', end($this->messages)['message'], $match);

        return $match[1];
    }
}