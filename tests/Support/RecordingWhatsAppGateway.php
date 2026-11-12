<?php

namespace Tests\Support;

use App\Whatsapp\WhatsAppGateway;

class RecordingWhatsAppGateway implements WhatsAppGateway
{
    public array $templates = [];
    public array $otps = [];

    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array
    {
        $this->templates[] = compact('to', 'template', 'variables');

        return ['id' => 'test-' . count($this->templates), 'status' => 'sent', 'error' => null];
    }

    public function sendOtp(string $to, string $template, string $code, string $language = 'fr'): array
    {
        $this->otps[] = compact('to', 'code');

        return ['id' => 'otp-' . count($this->otps), 'status' => 'sent', 'error' => null];
    }

    public function lastOtp(): string
    {
        return end($this->otps)['code'];
    }

    public function sentTo(string $template): array
    {
        return array_values(array_filter($this->templates, fn ($m) => $m['template'] === $template));
    }
}