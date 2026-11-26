<?php

namespace App\Services;

use App\Mail\VerificationCodeMail;
use App\Models\PasswordResetCode;
use App\Models\User;
use App\Support\Phone;
use App\Support\Translate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class PasswordResetService
{
    private const TTL_MINUTES = 10;

    private const MAX_ATTEMPTS = 5;

    public function __construct(private CodeSender $codes, private EmailNotifier $emails) {}

    /** Code par WhatsApp/SMS (téléphone) ou par email. Ne révèle jamais si le compte existe. */
    public function send(?string $rawPhone, ?string $email, ?string $channel = null): void
    {
        $key = $email ? 'email:'.mb_strtolower($email) : 'phone:'.Phone::normalize((string) $rawPhone);
        $limits = [["reset:wait:{$key}", 1, 60], ["reset:hour:{$key}", 3, 3600]];

        foreach ($limits as [$limitKey, $max]) {
            abort_if(RateLimiter::tooManyAttempts($limitKey, $max), 429, 'Trop de demandes. Réessayez plus tard.');
        }
        foreach ($limits as [$limitKey, , $seconds]) {
            RateLimiter::hit($limitKey, $seconds);
        }

        $user = $this->findUser($rawPhone, $email);

        if (! $user || ! $user->is_active) {
            return;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PasswordResetCode::updateOrCreate(
            ['user_id' => $user->id],
            ['code_hash' => $this->hash($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MINUTES)],
        );

        try {
            $email
                ? Mail::to($user->email)->send(tap(new VerificationCodeMail($code, 'reset'), fn ($m) => $m->lang = Translate::for($user)))
                : $this->codes->send($user->phone, $code, $channel);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function reset(?string $rawPhone, ?string $email, string $code, string $password): void
    {
        $user = $this->findUser($rawPhone, $email);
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
            $user->forceFill(['password' => $password, 'passwordless' => false])->save();
            $user->tokens()->delete();
            $record->delete();
        });

        $this->emails->passwordChanged($user);
    }

    /** Seuls un téléphone ou un email vérifiés permettent de réinitialiser. */
    private function findUser(?string $rawPhone, ?string $email): ?User
    {
        if ($email) {
            return User::whereRaw('LOWER(email) = ?', [mb_strtolower($email)])->whereNotNull('email_verified_at')->first();
        }

        return User::where('phone', Phone::normalize((string) $rawPhone))->whereNotNull('phone_verified_at')->first();
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
