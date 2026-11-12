<?php

namespace App\Services;

use App\Models\PhoneVerificationCode;
use App\Models\User;
use App\Support\Phone;
use App\Whatsapp\WhatsAppGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class PhoneVerificationService
{
    private const TTL_MINUTES  = 10;
    private const MAX_ATTEMPTS = 5;

    public function __construct(private WhatsAppGateway $gateway) {}

    /** Envoie un code de vérification sur WhatsApp. */
    public function send(User $user): void
    {
        abort_if(config('whatsapp.driver') === 'off', 503, 'La vérification par WhatsApp est désactivée.');
        abort_if(blank($user->phone), 422, 'Aucun numéro de téléphone à vérifier.');
        abort_if($user->phone_verified_at !== null, 409, 'Ce numéro est déjà vérifié.');

        $phone = Phone::normalize($user->phone);

        // Limites anti-abus : 1 code par minute, 3 par heure et par compte, 3 par jour et par numéro
        $limits = [
            ["otp:wait:{$user->id}", 1, 60],
            ["otp:user:{$user->id}", 3, 3600],
            ["otp:phone:{$phone}", 3, 86400],
        ];

        foreach ($limits as [$key, $max]) {
            abort_if(RateLimiter::tooManyAttempts($key, $max), 429, 'Trop de demandes de code. Réessayez plus tard.');
        }

        foreach ($limits as [$key, , $seconds]) {
            RateLimiter::hit($key, $seconds);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PhoneVerificationCode::updateOrCreate(
            ['user_id' => $user->id],
            [
                'phone'      => $phone,
                'code_hash'  => $this->hash($code),
                'attempts'   => 0,
                'expires_at' => now()->addMinutes(self::TTL_MINUTES),
            ],
        );

        $result = $this->gateway->sendOtp($phone, (string) config('whatsapp.templates.verification'), $code);

        if ($result['status'] !== 'sent') {
            PhoneVerificationCode::where('user_id', $user->id)->delete();

            abort(422, "Impossible d'envoyer le code sur WhatsApp : vérifiez que ce numéro utilise WhatsApp.");
        }
    }

    public function verify(User $user, string $code): void
    {
        $record = PhoneVerificationCode::where('user_id', $user->id)->first();

        // Le numéro a pu changer depuis l'envoi du code
        if (! $record || $record->expires_at->isPast() || $record->phone !== Phone::normalize((string) $user->phone)) {
            throw ValidationException::withMessages(['code' => ['Code expiré : demandez-en un nouveau.']]);
        }

        if ($record->attempts >= self::MAX_ATTEMPTS) {
            $record->delete();

            throw ValidationException::withMessages(['code' => ["Trop d'essais : demandez un nouveau code."]]);
        }

        if (! hash_equals($record->code_hash, $this->hash($code))) {
            $record->increment('attempts');

            throw ValidationException::withMessages(['code' => ['Code incorrect.']]);
        }

        $taken = User::where('id', '!=', $user->id)
            ->whereNotNull('phone_verified_at')
            ->where('phone', $record->phone)
            ->exists();

        abort_if($taken, 409, 'Ce numéro est déjà utilisé par un autre compte.');

        DB::transaction(function () use ($user, $record) {
            $user->forceFill(['phone' => $record->phone, 'phone_verified_at' => now()])->save();
            $record->delete();
        });
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}