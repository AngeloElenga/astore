<?php

namespace App\Push;

use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class FcmPushGateway implements PushGateway
{
    public function send(string $token, string $title, string $body, array $data): string
    {
        $credentials = $this->credentials();

        $response = Http::withToken($this->accessToken($credentials))
            ->timeout(5)
            ->post("https://fcm.googleapis.com/v1/projects/{$credentials['project_id']}/messages:send", [
                'message' => [
                    'token'        => $token,
                    'notification' => ['title' => $title, 'body' => $body],
                    'data'         => array_map('strval', $data),    // Firebase n'accepte que du texte
                    'android'      => ['priority' => 'high'],
                    // Navigateur / application installée : affichée par notre service worker, même onglet fermé
                    'webpush'      => ['headers' => ['Urgency' => 'high', 'TTL' => '86400']],
                ],
            ]);

        if ($response->successful()) {
            return 'sent';
        }

        $code = collect($response->json('error.details', []))->pluck('errorCode')->filter()->first();

        return ($response->status() === 404 || $code === 'UNREGISTERED') ? 'invalid' : 'failed';
    }

    private function credentials(): array
    {
        $path = (string) config('services.fcm.credentials');
        // Chemin relatif (ex. storage/app/firebase.json) : à partir du dossier du projet
        if ($path !== '' && ! preg_match('#^([A-Za-z]:[\\/]|/)#', $path)) {
            $path = base_path($path);
        }

        if (! is_file($path)) {
            throw new \RuntimeException('Fichier FIREBASE_CREDENTIALS introuvable.');
        }

        return json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
    }

    /** Jeton d'accès Google, valable une heure, gardé 50 minutes. */
    private function accessToken(array $credentials): string
    {
        return Cache::remember('fcm.access_token', 3000, function () use ($credentials) {
            $now = time();

            $assertion = JWT::encode([
                'iss'   => $credentials['client_email'],
                'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
                'aud'   => 'https://oauth2.googleapis.com/token',
                'iat'   => $now,
                'exp'   => $now + 3600,
            ], $credentials['private_key'], 'RS256');

            return Http::asForm()->timeout(10)
                ->post('https://oauth2.googleapis.com/token', [
                    'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                    'assertion'  => $assertion,
                ])
                ->throw()
                ->json('access_token');
        });
    }
}