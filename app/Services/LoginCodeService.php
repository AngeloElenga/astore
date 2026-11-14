<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\LoginCode;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class LoginCodeService
{
    private const TTL_MINUTES  = 10;
    private const MAX_ATTEMPTS = 5;

    public function __construct(private CodeSender $codes) {}

    /** Envoie un code de connexion. Ne révèle jamais si le numéro a un compte. */
    public function send(string $rawPhone, ?string $channel = null): void
    {
        $phone  = Phone::normalize($rawPhone);
        $limits = [["login:wait:{$phone}", 1, 60], ["login:hour:{$phone}", 5, 3600]];

        foreach ($limits as [$key, $max]) {
            abort_if(RateLimiter::tooManyAttempts($key, $max), 429, 'Trop de demandes. Réessayez plus tard.');
        }
        foreach ($limits as [$key, , $seconds]) {
            RateLimiter::hit($key, $seconds);
        }

        if (! $user = $this->findUser($phone)) {
            return;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        LoginCode::updateOrCreate(
            ['user_id' => $user->id],
            ['code_hash' => $this->hash($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MINUTES)],
        );

        try {
            $this->codes->send($phone, $code, $channel);
        } catch (\Throwable $e) {
            report($e);   // même réponse pour tout le monde
        }
    }

    /** Vérifie le code (utilisable une seule fois) et retourne l'utilisateur. */
    public function attempt(string $rawPhone, string $code): User
    {
        $user   = $this->findUser(Phone::normalize($rawPhone));
        $record = $user ? LoginCode::where('user_id', $user->id)->first() : null;

        $invalid = fn () => ValidationException::withMessages(['code' => ['Code incorrect ou expiré.']]);

        if (! $record || $record->expires_at->isPast()) {
            throw $invalid();
        }

        if ($record->attempts >= self::MAX_ATTEMPTS) {
            $record->delete();

            throw $invalid();
        }

        if (! hash_equals($record->code_hash, $this->hash($code))) {
            $record->increment('attempts');

            throw $invalid();
        }

        $record->delete();

        return $user;
    }

    /** Numéro vérifié, compte actif. Les administrateurs se connectent toujours par mot de passe. */
    private function findUser(string $phone): ?User
    {
        return User::where('phone', $phone)
            ->whereNotNull('phone_verified_at')
            ->where('is_active', true)
            ->where('role', '!=', UserRole::Admin->value)
            ->first();
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}