<?php // CloudWhatsAppGateway.php

namespace App\Whatsapp;

use Illuminate\Support\Facades\Http;

/** Envoi réel via l'API officielle WhatsApp Cloud de Meta. */
class CloudWhatsAppGateway implements WhatsAppGateway
{
    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array
    {
        $config = config('whatsapp');

        $response = Http::withToken($config['token'])
            ->timeout(10)
            ->post("https://graph.facebook.com/{$config['api_version']}/{$config['phone_number_id']}/messages", [
                'messaging_product' => 'whatsapp',
                'to'                => $to,
                'type'              => 'template',
                'template'          => [
                    'name'       => $template,
                    'language'   => ['code' => $language],
                    'components' => [[
                        'type'       => 'body',
                        'parameters' => array_map(
                            fn ($value) => ['type' => 'text', 'text' => (string) $value],
                            array_values($variables)
                        ),
                    ]],
                ],
            ]);

        if ($response->successful()) {
            return ['id' => $response->json('messages.0.id'), 'status' => 'sent', 'error' => null];
        }

        return [
            'id'     => null,
            'status' => 'failed',
            'error'  => (string) $response->json('error.message', 'http_' . $response->status()),
        ];
    }
}