<?php

namespace App\Services;

use App\Mail\VerificationCodeMail;
use App\Models\EmailVerificationCode;
use App\Models\User;
use App\Support\Translate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class EmailVerificationService
{
    private const TTL_MINUTES = 30;

    private const MAX_ATTEMPTS = 5;

    public function __construct(private EmailNotifier $emails) {}

    public function send(User $user): void
    {
        abort_if(! $user->email, 422, 'Ajoutez d’abord une adresse email dans vos paramètres.');
        abort_if($user->email_verified_at !== null, 409, 'Cette adresse email est déjà vérifiée.');

        $limits = [["mail:wait:{$user->id}", 1, 60], ["mail:user:{$user->id}", 5, 3600]];

        foreach ($limits as [$key, $max]) {
            abort_if(RateLimiter::tooManyAttempts($key, $max), 429, 'Trop de demandes de code. Réessayez plus tard.');
        }
        foreach ($limits as [$key, , $seconds]) {
            RateLimiter::hit($key, $seconds);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        EmailVerificationCode::updateOrCreate(
            ['user_id' => $user->id],
            ['email' => mb_strtolower($user->email), 'code_hash' => $this->hash($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MINUTES)],
        );

        Mail::to($user->email)->send(tap(new VerificationCodeMail($code), fn ($m) => $m->lang = Translate::for($user)));
    }

    public function verify(User $user, string $code): void
    {
        $record = EmailVerificationCode::where('user_id', $user->id)->first();

        if (! $record || $record->expires_at->isPast() || $record->email !== mb_strtolower($user->email)) {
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

        DB::transaction(function () use ($user, $record) {
            $user->forceFill(['email_verified_at' => now()])->save();
            $record->delete();
        });

        // L'adresse est maintenant sûre : on y envoie la copie des conditions acceptées
        $this->emails->legalRecord($user);
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
