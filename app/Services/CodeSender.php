<?php

namespace App\Services;

use App\Sms\SmsGateway;
use App\Support\Translate;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Support\Facades\RateLimiter;

class CodeSender
{
    public function __construct(
        private SmsGateway $sms,
        private WhatsAppGateway $whatsapp,
        private PlatformSettings $settings,
    ) {}

    /**
     * WhatsApp d'abord, SMS en secours. Un canal précisé = choix de l'utilisateur (pas de secours automatique).
     * Retourne le canal réellement utilisé.
     */
    public function send(string $phone, string $code, ?string $channel = null): string
    {
        $rules = $this->settings->all()['otp'];
        $explicit = $channel !== null;
        $channel = $channel ?? $rules['channel'];

        if ($channel === 'whatsapp') {
            if ($this->viaWhatsApp($phone, $code)) {
                return 'whatsapp';
            }

            abort_if($explicit || ! $rules['fallback'], 422, "Impossible d'envoyer le code sur WhatsApp. Recevez-le par SMS.");
        }

        $this->viaSms($phone, $code, (int) $rules['daily_sms_cap']);

        return 'sms';
    }

    private function viaWhatsApp(string $phone, string $code): bool
    {
        if (config('whatsapp.driver') === 'off') {
            return false;
        }

        try {
            $result = $this->whatsapp->sendOtp($phone, (string) config('whatsapp.templates.verification'), $code,
                WhatsAppService::language(Translate::current()));

            return $result['status'] === 'sent';
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }

    private function viaSms(string $phone, string $code, int $dailyCap): void
    {
        // Plafond quotidien : une attaque ne peut pas faire envoyer des milliers de SMS payants
        abort_if(RateLimiter::tooManyAttempts('sms:daily', $dailyCap), 503, "L'envoi de SMS est momentanément suspendu. Réessayez par WhatsApp.");
        RateLimiter::hit('sms:daily', 86400);

        $result = $this->sms->send($phone, Translate::text("AStore : votre code est {$code}. Il expire dans 10 minutes. Ne le communiquez à personne."));

        abort_unless($result['status'] === 'sent', 422, "Le code n'a pas pu être envoyé. Vérifiez le numéro.");
    }
}
