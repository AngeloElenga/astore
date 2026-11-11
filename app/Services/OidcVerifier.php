<?php

namespace App\Services;

use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class OidcVerifier
{
    private const PROVIDERS = [
        'google' => [
            'jwks'    => 'https://www.googleapis.com/oauth2/v3/certs',
            'issuers' => ['https://accounts.google.com', 'accounts.google.com'],
        ],
        'apple' => [
            'jwks'    => 'https://appleid.apple.com/auth/keys',
            'issuers' => ['https://appleid.apple.com'],
        ],
    ];

    /** Vérifie la signature, l'émetteur, le destinataire et l'expiration. Retourne les informations du jeton. */
    public function verify(string $provider, string $idToken): array
    {
        $config    = self::PROVIDERS[$provider];
        $audiences = array_values(array_filter(array_map('trim', explode(',', (string) config("services.{$provider}.client_ids")))));

        abort_if($audiences === [], 500, "La connexion {$provider} n'est pas configurée.");

        JWT::$leeway = 60;   // tolère un léger décalage d'horloge

        $claims = null;

        // Deuxième essai avec des clés fraîches : les fournisseurs changent leurs clés régulièrement
        foreach ([false, true] as $refresh) {
            try {
                $claims = (array) JWT::decode($idToken, $this->keys($provider, $config['jwks'], $refresh));
                break;
            } catch (\Throwable $e) {
                $claims = null;
            }
        }

        $valid = $claims
            && in_array($claims['iss'] ?? null, $config['issuers'], true)
            && array_intersect((array) ($claims['aud'] ?? []), $audiences) !== []
            && ! empty($claims['sub']);

        if (! $valid) {
            throw ValidationException::withMessages(['id_token' => ['Jeton invalide ou expiré.']]);
        }

        return $claims;
    }

    private function keys(string $provider, string $url, bool $refresh): array
    {
        $cacheKey = "oidc.jwks.{$provider}";

        if ($refresh) {
            Cache::forget($cacheKey);
        }

        $jwks = Cache::remember($cacheKey, 3600, fn () => Http::timeout(10)->get($url)->throw()->json());

        return JWK::parseKeySet($jwks, 'RS256');
    }
}