<?php

namespace App\Services;

use App\Models\User;
use App\Models\WhatsAppMessage;
use App\Support\Phone;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Support\Facades\DB;

class WhatsAppService
{
    private const MAX_ATTEMPTS = 3;

    public function __construct(private WhatsAppGateway $gateway) {}

    /** Met un message en file, seulement si l'utilisateur a consenti. */
    public function queue(User $user, string $templateKey, array $variables): ?WhatsAppMessage
    {
        if (config('whatsapp.driver') === 'off' || $user->whatsapp_opt_in_at === null || blank($user->phone)) {
            return null;
        }

        $message = WhatsAppMessage::create([
            'user_id' => $user->id,
            'to' => Phone::normalize($user->phone),
            'template_name' => config("whatsapp.templates.{$templateKey}"),
            'language' => self::language($user->messageLocale()),
            'variables' => array_values($variables),
        ]);

        // Envoi presque immédiat, une fois la transaction en cours validée ; le planificateur reprend en cas d'échec
        DB::afterCommit(function () use ($message) {
            try {
                $this->send($message->id);
            } catch (\Throwable $e) {
                report($e);
            }
        });

        return $message;
    }

    /** Le modèle dans la langue du client s'il est approuvé chez Meta, sinon en français. */
    public static function language(string $locale): string
    {
        return $locale !== 'fr' && in_array($locale, (array) config('whatsapp.languages'), true) ? $locale : 'fr';
    }

    public function send(string $id): void
    {
        $message = DB::transaction(function () use ($id) {
            $message = WhatsAppMessage::whereKey($id)->lockForUpdate()->first();

            if (! $message || $message->status !== 'pending') {
                return null;
            }

            $message->update(['status' => 'sending', 'attempts' => $message->attempts + 1]);

            return $message;
        });

        if (! $message) {
            return;
        }

        try {
            $result = $this->gateway->sendTemplate($message->to, $message->template_name, $message->variables, $message->language ?: 'fr');
        } catch (\Throwable $e) {
            report($e);
            $result = ['id' => null, 'status' => 'failed', 'error' => 'gateway_error'];
        }

        if ($result['status'] === 'sent') {
            $message->update([
                'status' => 'sent',
                'provider_message_id' => $result['id'],
                'sent_at' => now(),
                'error' => null,
            ]);

            return;
        }

        $message->update([
            'status' => $message->attempts >= self::MAX_ATTEMPTS ? 'failed' : 'pending',
            'error' => $result['error'],
        ]);
    }

    /** Reprend les messages en attente (planificateur, chaque minute). */
    public function processPending(): int
    {
        $ids = WhatsAppMessage::where('status', 'pending')->orderBy('created_at')->limit(50)->pluck('id');

        foreach ($ids as $id) {
            $this->send($id);
        }

        return $ids->count();
    }
}
