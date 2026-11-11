<?php // WhatsAppGateway.php

namespace App\Whatsapp;

interface WhatsAppGateway
{
    /** @return array{id: ?string, status: 'sent'|'failed', error: ?string} */
    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array;
}