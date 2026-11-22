<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Achat sans compte : nom + numéro confirmé par un code WhatsApp/SMS.
 * Un compte client « express » est créé (ou retrouvé) en coulisse : le client peut suivre sa commande,
 * être remboursé, et créer un mot de passe plus tard s'il le souhaite.
 */
class ExpressAccountService
{
    private const TTL = 10;          // minutes
    private const MAX_ATTEMPTS = 5;

    public function __construct(private CodeSender $codes) {}

    public function send(string $rawPhone, ?string $channel = null): void
    {
        $phone = Phone::normalize($rawPhone);
        abort_unless(preg_match('/^243[0-9]{9}$/', $phone), 422, 'Numéro invalide : un numéro congolais, par exemple 081 234 5678.');

        foreach ([["express:wait:{$phone}", 1, 60], ["express:hour:{$phone}", 5, 3600]] as [$key, $max, $seconds]) {
            abort_if(RateLimiter::tooManyAttempts($key, $max), 429, 'Trop de demandes. Réessayez dans une minute.');
            RateLimiter::hit($key, $seconds);
        }

        $existing = User::where('phone', $phone)->first();
        abort_if($existing && $existing->role !== UserRole::Client, 422, 'Ce numéro appartient à un compte vendeur, livreur ou admin : connectez-vous avec votre mot de passe.');
        abort_if($existing && ! $existing->is_active, 422, 'Ce compte est suspendu. Contactez le support.');

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        Cache::put($this->key($phone), ['hash' => $this->hash($code), 'attempts' => 0], now()->addMinutes(self::TTL));

        $this->codes->send($phone, $code, $channel);
    }

    /** @return array{user: User, created: bool} */
    public function confirm(string $rawPhone, string $code, string $name, bool $whatsapp, ?string $ip, ?string $referral): array
    {
        $phone  = Phone::normalize($rawPhone);
        $record = Cache::get($this->key($phone));
        $invalid = fn () => ValidationException::withMessages(['code' => ['Code incorrect ou expiré.']]);

        if (! $record) {
            throw $invalid();
        }
        if ($record['attempts'] >= self::MAX_ATTEMPTS) {
            Cache::forget($this->key($phone));
            throw $invalid();
        }
        if (! hash_equals($record['hash'], $this->hash($code))) {
            $record['attempts']++;
            Cache::put($this->key($phone), $record, now()->addMinutes(self::TTL));
            throw $invalid();
        }
        Cache::forget($this->key($phone));

        $user = User::where('phone', $phone)->first();
        abort_if($user && $user->role !== UserRole::Client, 422, 'Ce numéro appartient à un compte vendeur, livreur ou admin.');

        $created = false;
        if (! $user) {
            $user = new User(['name' => Str::limit(trim($name), 120, ''), 'phone' => $phone]);
            $user->role = UserRole::Client;
            $user->is_active = true;
            $user->passwordless = true;
            $user->phone_verified_at = now();             // il vient de prouver qu'il a ce téléphone
            $user->whatsapp_opt_in_at = $whatsapp ? now() : null;
            $user->save();
            $created = true;
        } elseif ($user->phone_verified_at === null) {
            $user->forceFill(['phone_verified_at' => now()])->save();
        }

        app(LegalService::class)->acceptAll($user, $ip);   // il a coché les conditions pour commander

        if ($created) {
            app(ReferralService::class)->attach($user, $referral);
        }

        return ['user' => $user->refresh(), 'created' => $created];
    }

    private function key(string $phone): string
    {
        return 'express-code:' . hash('sha256', $phone);
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
