<?php

namespace App\Whatsapp;

use Illuminate\Support\Facades\Http;

/** Envoi réel via l'API officielle WhatsApp Cloud de Meta. */
class CloudWhatsAppGateway implements WhatsAppGateway
{
    public function sendTemplate(string $to, string $template, array $variables, string $language = 'fr'): array
    {
        return $this->post($to, [
            'name'       => $template,
            'language'   => ['code' => $language],
            'components' => [[
                'type'       => 'body',
                'parameters' => array_map(
                    fn ($value) => ['type' => 'text', 'text' => (string) $value],
                    array_values($variables)
                ),
            ]],
        ]);
    }

    /**
     * Un modèle d'authentification avec bouton « copier le code » reçoit le code deux fois :
     * dans le corps du message et dans le bouton. Si Meta change ce format, c'est ici qu'on ajuste.
     */
    public function sendOtp(string $to, string $template, string $code, string $language = 'fr'): array
    {
        return $this->post($to, [
            'name'       => $template,
            'language'   => ['code' => $language],
            'components' => [
                ['type' => 'body', 'parameters' => [['type' => 'text', 'text' => $code]]],
                ['type' => 'button', 'sub_type' => 'url', 'index' => '0', 'parameters' => [['type' => 'text', 'text' => $code]]],
            ],
        ]);
    }

    private function post(string $to, array $template): array
    {
        $config = config('whatsapp');

        $response = Http::withToken($config['token'])
            ->timeout(10)
            ->post("https://graph.facebook.com/{$config['api_version']}/{$config['phone_number_id']}/messages", [
                'messaging_product' => 'whatsapp',
                'to'                => $to,
                'type'              => 'template',
                'template'          => $template,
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