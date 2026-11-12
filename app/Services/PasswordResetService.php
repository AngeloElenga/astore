<?php

namespace App\Services;

use App\Models\PasswordResetCode;
use App\Models\User;
use App\Support\Phone;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class PasswordResetService
{
    private const TTL_MINUTES  = 10;
    private const MAX_ATTEMPTS = 5;

    public function __construct(private WhatsAppGateway $gateway) {}

    /** Envoie un code. Ne révèle jamais si le numéro a un compte. */
    public function send(string $rawPhone): void
    {
        $phone = Phone::normalize($rawPhone);

        // Les limites s'appliquent que le compte existe ou non
        $limits = [["reset:wait:{$phone}", 1, 60], ["reset:hour:{$phone}", 3, 3600]];

        foreach ($limits as [$key, $max]) {
            abort_if(RateLimiter::tooManyAttempts($key, $max), 429, 'Trop de demandes. Réessayez plus tard.');
        }

        foreach ($limits as [$key, , $seconds]) {
            RateLimiter::hit($key, $seconds);
        }

        $user = User::where('phone', $phone)->whereNotNull('phone_verified_at')->where('is_active', true)->first();

        if (! $user || config('whatsapp.driver') === 'off') {
            return;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PasswordResetCode::updateOrCreate(
            ['user_id' => $user->id],
            ['code_hash' => $this->hash($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MINUTES)],
        );

        try {
            $this->gateway->sendOtp($phone, (string) config('whatsapp.templates.verification'), $code);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function reset(string $rawPhone, string $code, string $password): void
    {
        $phone  = Phone::normalize($rawPhone);
        $user   = User::where('phone', $phone)->whereNotNull('phone_verified_at')->first();
        $record = $user ? PasswordResetCode::where('user_id', $user->id)->first() : null;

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

        DB::transaction(function () use ($user, $record, $password) {
            $user->forceFill(['password' => $password])->save();   // haché automatiquement
            $user->tokens()->delete();                             // toutes les connexions en cours sont coupées
            $record->delete();
        });
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}