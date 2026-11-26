<?php

namespace App\Whatsapp;

interface WhatsAppGateway
{
    /** @return array{id: ?string, status: 'sent'|'failed', error: ?string} */
    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array;

    /** Envoie un code de vérification (modèle de catégorie « authentification »). */
    public function sendOtp(string $to, string $template, string $code, string $language = 'fr'): array;
}
