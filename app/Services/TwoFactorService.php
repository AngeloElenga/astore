<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorService
{
    private Google2FA $google2fa;

    public function __construct()
    {
        $this->google2fa = new Google2FA();
    }

    /** Étape 1 : nouveau secret, à scanner. Pas encore actif. */
    public function begin(User $user): array
    {
        $secret = $this->google2fa->generateSecretKey(32);

        $user->forceFill([
            'two_factor_secret'         => $secret,
            'two_factor_confirmed_at'   => null,
            'two_factor_recovery_codes' => null,
            'two_factor_last_ts'        => null,
        ])->save();

        return [
            'secret'     => $secret,
            'otpauthUrl' => $this->google2fa->getQRCodeUrl(config('app.name'), $user->email, $secret),
        ];
    }

    /** Étape 2 : premier code juste, on active et on donne les codes de secours (une seule fois). */
    public function confirm(User $user, string $code): array
    {
        abort_unless($user->two_factor_secret, 409, "Commencez par l'étape de configuration.");
        abort_unless($this->check($user, $code, allowRecovery: false), 422, 'Code incorrect. Vérifiez l’heure de votre téléphone.');

        $codes = collect(range(1, 8))->map(fn () => Str::upper(Str::random(5) . '-' . Str::random(5)));

        $user->forceFill([
            'two_factor_confirmed_at'   => now(),
            'two_factor_recovery_codes' => $codes->map(fn ($c) => Hash::make($c))->all(),
        ])->save();

        return $codes->all();
    }

    /** Vérifie un code de l'application, ou un code de secours (utilisable une seule fois). */
    public function check(User $user, string $input, bool $allowRecovery = true): bool
    {
        $input = Str::upper(trim($input));

        if (preg_match('/^\d{6}$/', $input)) {
            // Accepte le code actuel et le précédent (décalage d'horloge), jamais un code déjà utilisé
            $result = $this->google2fa->verifyKeyNewer($user->two_factor_secret, $input, (int) $user->two_factor_last_ts, 1);

            if ($result === false) {
                return false;
            }

            $user->forceFill(['two_factor_last_ts' => is_int($result) ? $result : $this->google2fa->getTimestamp()])->save();

            return true;
        }

        if (! $allowRecovery) {
            return false;
        }

        $codes = $user->two_factor_recovery_codes ?? [];

        foreach ($codes as $index => $hash) {
            if (Hash::check($input, $hash)) {
                unset($codes[$index]);
                $user->forceFill(['two_factor_recovery_codes' => array_values($codes)])->save();

                return true;
            }
        }

        return false;
    }

    public function disable(User $user): void
    {
        $user->forceFill([
            'two_factor_secret' => null, 'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null, 'two_factor_last_ts' => null,
        ])->save();
    }
}