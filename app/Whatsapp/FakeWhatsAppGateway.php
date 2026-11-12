<?php // FakeWhatsAppGateway.php

namespace App\Whatsapp;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/** Simulation : écrit dans storage/logs/laravel.log, n'envoie rien. */
class FakeWhatsAppGateway implements WhatsAppGateway
{
    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array
    {
        // Un numéro finissant par 0000 simule « pas sur WhatsApp »
        if (str_ends_with($to, '0000')) {
            return ['id' => null, 'status' => 'failed', 'error' => 'not_on_whatsapp'];
        }

        Log::info('[WhatsApp simulé]', compact('to', 'template', 'variables'));

        return ['id' => 'fake-' . Str::uuid(), 'status' => 'sent', 'error' => null];
    }

    public function sendOtp(string $to, string $template, string $code, string $language = 'fr'): array
    {
        if (str_ends_with($to, '0000')) {
            return ['id' => null, 'status' => 'failed', 'error' => 'not_on_whatsapp'];
        }

        Log::info('[WhatsApp simulé] code de vérification', compact('to', 'code'));

        return ['id' => 'fake-' . Str::uuid(), 'status' => 'sent', 'error' => null];
    }
}