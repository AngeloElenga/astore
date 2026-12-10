<?php

namespace App\Services\Ai;

use App\Services\PlatformSettings;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Point d'entrée unique vers l'IA. Ne dépend d'aucun fournisseur : Gemini par défaut (gratuit au départ),
 * un fournisseur de secours si le premier refuse, et un plafond quotidien pour rester dans les quotas gratuits.
 *
 * Règle d'or : on n'envoie JAMAIS de données personnelles (noms, téléphones, adresses) — seulement des
 * contenus publics (produits, recherches).
 */
class AiClient
{
    public function __construct(private PlatformSettings $settings) {}

    public function available(): bool
    {
        return $this->configured(config('services.ai.provider')) || $this->configured(config('services.ai.fallback'));
    }

    /**
     * Demande une réponse JSON.
     *
     * @param  array<int, array{mime: string, data: string}>  $images  images en binaire (jpeg/png/webp)
     */
    public function json(string $system, string $prompt, array $images = [], int $maxTokens = 1200): array
    {
        $this->guardQuota();

        // Avec une photo : le fournisseur qui voit les images d'abord ; sans photo : le plus rapide d'abord
        $order = $images
            ? [config('services.ai.provider'), config('services.ai.fallback')]
            : [config('services.ai.text_provider'), config('services.ai.provider'), config('services.ai.fallback')];

        $errors = [];
        foreach (array_unique(array_filter($order)) as $provider) {
            if (! $this->configured($provider)) {
                continue;
            }
            try {
                $text = match ($provider) {
                    'gemini' => $this->gemini($system, $prompt, $images, $maxTokens),
                    'groq' => $this->openAiCompatible('https://api.groq.com/openai/v1', config('services.ai.groq.key'),
                        $images && config('services.ai.groq.vision_model') ? config('services.ai.groq.vision_model') : config('services.ai.groq.model'),
                        $system, $prompt, config('services.ai.groq.vision_model') ? $images : [], $maxTokens),
                    'openai' => $this->openAiCompatible(config('services.ai.openai.base_url'), config('services.ai.openai.key'),
                        config('services.ai.openai.model'), $system, $prompt, $images, $maxTokens),
                    default => throw new AiException("Fournisseur inconnu : {$provider}"),
                };

                Cache::increment($this->quotaKey());

                return $this->decode($text);
            } catch (\Throwable $e) {
                $errors[] = "{$provider}: {$e->getMessage()}";
                Log::warning('IA indisponible', ['provider' => $provider, 'error' => $e->getMessage()]);
            }
        }

        throw new AiException($errors ? 'Assistant IA indisponible pour le moment.' : "L'assistant IA n'est pas configuré (clé manquante).");
    }

    private function configured(?string $provider): bool
    {
        return match ($provider) {
            'gemini' => filled(config('services.ai.gemini.key')),
            'groq' => filled(config('services.ai.groq.key')),
            'openai' => filled(config('services.ai.openai.key')) && filled(config('services.ai.openai.model')),
            default => false,
        };
    }

    private function quotaKey(): string
    {
        return 'ai_calls_'.now()->format('Y-m-d');
    }

    /** Plafond quotidien (Paramètres → IA) : au-delà, l'IA se met en pause jusqu'au lendemain. */
    private function guardQuota(): void
    {
        $limit = (int) ($this->settings->all()['ai']['daily_limit'] ?? 500);
        Cache::add($this->quotaKey(), 0, now()->endOfDay());

        if ($limit > 0 && (int) Cache::get($this->quotaKey(), 0) >= $limit) {
            throw new AiException("Limite quotidienne de l'assistant IA atteinte : réessayez demain.");
        }
    }

    public function usedToday(): int
    {
        return (int) Cache::get($this->quotaKey(), 0);
    }

    private function gemini(string $system, string $prompt, array $images, int $maxTokens): string
    {
        $parts = [['text' => $prompt]];
        foreach ($images as $img) {
            $parts[] = ['inline_data' => ['mime_type' => $img['mime'], 'data' => base64_encode($img['data'])]];
        }

        $model = config('services.ai.gemini.model');
        // Délais courts : si Google est lent ou saturé (503), on passe vite au fournisseur de secours
        $response = Http::connectTimeout(8)->timeout(25)
            ->retry(2, 1500, fn ($e) => $e instanceof RequestException && in_array($e->response->status(), [429, 503], true), throw: false)
            ->withHeaders(['x-goog-api-key' => config('services.ai.gemini.key')])
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                'systemInstruction' => ['parts' => [['text' => $system]]],
                'contents' => [['role' => 'user', 'parts' => $parts]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'temperature' => 0.4,
                    'maxOutputTokens' => $maxTokens,
                ],
            ]);

        if (! $response->successful()) {
            throw new AiException('Gemini '.$response->status().' : '.mb_substr($response->body(), 0, 200));
        }

        return (string) collect($response->json('candidates.0.content.parts', []))->pluck('text')->implode('');
    }

    private function openAiCompatible(string $baseUrl, ?string $key, ?string $model, string $system, string $prompt, array $images, int $maxTokens): string
    {
        $content = [['type' => 'text', 'text' => $prompt]];
        foreach ($images as $img) {
            $content[] = ['type' => 'image_url', 'image_url' => ['url' => "data:{$img['mime']};base64,".base64_encode($img['data'])]];
        }

        // Les modèles « qui réfléchissent » (gpt-oss) : réflexion courte, et de la place pour la réponse
        $reasoning = str_contains((string) $model, 'gpt-oss');

        $response = Http::connectTimeout(8)->timeout(30)->withToken((string) $key)->post(rtrim($baseUrl, '/').'/chat/completions', array_filter([
            'model' => $model,
            'temperature' => 0.4,
            'max_tokens' => $reasoning ? $maxTokens + 1500 : $maxTokens,
            'reasoning_effort' => $reasoning ? 'low' : null,
            'response_format' => ['type' => 'json_object'],
            'messages' => [
                ['role' => 'system', 'content' => $system."\nRéponds uniquement avec un objet JSON valide."],
                ['role' => 'user', 'content' => $images ? $content : $prompt],
            ],
        ], fn ($v) => $v !== null));

        if (! $response->successful()) {
            throw new AiException("{$baseUrl} ".$response->status().' : '.mb_substr($response->body(), 0, 200));
        }

        return (string) $response->json('choices.0.message.content', '');
    }

    /**
     * Conversation en texte libre (assistant) : historique court, réponse en français simple.
     * Même chaîne de secours et même plafond quotidien que json().
     *
     * @param  list<array{role: string, content: string}>  $messages  role : user | assistant (la dernière est la question)
     */
    public function chat(string $system, array $messages, int $maxTokens = 700): string
    {
        $this->guardQuota();

        $errors = [];
        foreach (array_unique(array_filter([config('services.ai.provider'), config('services.ai.fallback')])) as $provider) {
            if (! $this->configured($provider)) {
                continue;
            }
            try {
                $text = match ($provider) {
                    'gemini' => $this->geminiChat($system, $messages, $maxTokens),
                    'groq' => $this->openAiChat('https://api.groq.com/openai/v1', config('services.ai.groq.key'),
                        config('services.ai.groq.model'), $system, $messages, $maxTokens),
                    'openai' => $this->openAiChat(config('services.ai.openai.base_url'), config('services.ai.openai.key'),
                        config('services.ai.openai.model'), $system, $messages, $maxTokens),
                    default => throw new AiException("Fournisseur inconnu : {$provider}"),
                };

                $text = trim($text);
                if ($text === '') {
                    throw new AiException('Réponse vide.');
                }

                Cache::increment($this->quotaKey());

                return $text;
            } catch (\Throwable $e) {
                $errors[] = "{$provider}: {$e->getMessage()}";
                Log::warning('Assistant IA indisponible', ['provider' => $provider, 'error' => $e->getMessage()]);
            }
        }

        throw new AiException($errors ? "L'assistant IA est indisponible pour le moment." : "L'assistant IA n'est pas configuré (clé manquante).");
    }

    private function geminiChat(string $system, array $messages, int $maxTokens): string
    {
        $contents = array_map(fn (array $m) => [
            'role' => $m['role'] === 'assistant' ? 'model' : 'user',
            'parts' => [['text' => $m['content']]],
        ], $messages);

        $model = config('services.ai.gemini.chat_model');
        $response = Http::connectTimeout(8)->timeout(25)
            ->retry(2, 1500, fn ($e) => $e instanceof RequestException && in_array($e->response->status(), [429, 503], true), throw: false)
            ->withHeaders(['x-goog-api-key' => config('services.ai.gemini.key')])
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                'systemInstruction' => ['parts' => [['text' => $system]]],
                'contents' => $contents,
                'generationConfig' => ['temperature' => 0.3, 'maxOutputTokens' => $maxTokens],
            ]);

        if (! $response->successful()) {
            throw new AiException('Gemini '.$response->status().' : '.mb_substr($response->body(), 0, 200));
        }

        return (string) collect($response->json('candidates.0.content.parts', []))->pluck('text')->implode('');
    }

    private function openAiChat(string $baseUrl, ?string $key, ?string $model, string $system, array $messages, int $maxTokens): string
    {
        $reasoning = str_contains((string) $model, 'gpt-oss');

        $response = Http::connectTimeout(8)->timeout(30)->withToken((string) $key)->post(rtrim($baseUrl, '/').'/chat/completions', array_filter([
            'model' => $model,
            'temperature' => 0.3,
            'max_tokens' => $reasoning ? $maxTokens + 1500 : $maxTokens,
            'reasoning_effort' => $reasoning ? 'low' : null,
            'messages' => array_merge([['role' => 'system', 'content' => $system]], $messages),
        ], fn ($v) => $v !== null));

        if (! $response->successful()) {
            throw new AiException("{$baseUrl} ".$response->status().' : '.mb_substr($response->body(), 0, 200));
        }

        return (string) $response->json('choices.0.message.content', '');
    }

    /** Extrait le JSON, même entouré de texte ou de ```json. */
    private function decode(string $text): array
    {
        $text = trim($text);
        if (preg_match('/\{.*\}/s', $text, $m)) {
            $text = $m[0];
        }
        $data = json_decode($text, true);

        if (! is_array($data)) {
            throw new AiException('Réponse illisible.');
        }

        return $data;
    }
}
