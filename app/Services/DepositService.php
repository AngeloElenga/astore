<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DepositService
{
    public function __construct(
        private LedgerService $ledger,
        private PlatformSettings $settings,
    ) {}

    public function balance(User $driver, Currency $currency): int
    {
        return $this->ledger->balance(LedgerAccount::DriverDeposit, $driver->id, $currency);
    }

    /** Caution reçue en main propre ou par mobile money (saisie par l'admin). */
    public function receive(User $driver, Currency $currency, int $cents, ?string $note = null): int
    {
        $this->ledger->add(LedgerAccount::DriverDeposit, $driver->id, $currency, $cents, 'deposit_received', null, null, true, $note);

        return $this->balance($driver, $currency);
    }

    /** Retient une partie de la caution pour couvrir une perte : elle devient un revenu de la plateforme. */
    public function deduct(User $driver, Currency $currency, int $cents, ?string $note = null): int
    {
        return DB::transaction(function () use ($driver, $currency, $cents, $note) {
            $this->assertEnough($driver, $currency, $cents);

            $this->ledger->add(LedgerAccount::DriverDeposit, $driver->id, $currency, -$cents, 'deposit_deduction', null, null, true, $note);
            $this->ledger->add(LedgerAccount::Platform, null, $currency, $cents, 'deposit_deduction', note: $note);

            return $this->balance($driver, $currency);
        });
    }

    /** Rend la caution au livreur (fin de collaboration). */
    public function giveBack(User $driver, Currency $currency, int $cents, ?string $note = null): int
    {
        return DB::transaction(function () use ($driver, $currency, $cents, $note) {
            $this->assertEnough($driver, $currency, $cents);

            $this->ledger->add(LedgerAccount::DriverDeposit, $driver->id, $currency, -$cents, 'deposit_returned', null, null, true, $note);

            return $this->balance($driver, $currency);
        });
    }

    /** Un livreur ne peut être validé qu'avec un dossier complet et une caution suffisante. */
        /** Un livreur ne peut être validé qu'avec un dossier complet et une caution suffisante. */
    public function assertReadyForValidation(User $driver): void
    {
        $profile = $driver->driverProfile;
        $errors  = [];

        // 1. Vérification de l'identité (avec la photo) et du garant
        $kycFields = [
            'id_document_type',
            'id_document_number',
            'id_document_photo',
            'guarantor_name',
            'guarantor_phone',
        ];

        foreach ($kycFields as $field) {
            if (blank($profile?->{$field})) {
                $errors[] = 'Le dossier d\'identité du livreur est incomplet (pièce d\'identité, photo et garant requis).';
                break;
            }
        }

        // 2. Vérification du compte Mobile Money (pour les avances et paiements)
        if (blank($profile?->mobile_money_provider) || blank($profile?->mobile_money_number)) {
            $errors[] = 'Le compte Mobile Money du livreur est manquant (opérateur et numéro requis).';
        }

        // 3. Vérification de la caution minimale (inchangée)
        $minimum = $this->settings->all()['driver']['deposit_min'];

        $depositOk = collect(Currency::cases())->contains(
            fn (Currency $c) => $this->balance($driver, $c) >= (int) round(((float) $minimum[$c->value]) * 100)
        );

        if (! $depositOk) {
            $errors[] = "La caution minimale n'a pas été reçue ({$minimum['USD']} USD ou {$minimum['CDF']} FC).";
        }

        if ($errors) {
            throw ValidationException::withMessages(['is_validated' => $errors]);
        }
    }


    private function assertEnough(User $driver, Currency $currency, int $cents): void
    {
        $balance = $this->balance($driver, $currency);

        if ($cents > $balance) {
            throw ValidationException::withMessages([
                'amount' => ['Le montant dépasse la caution (' . number_format($balance / 100, 2, '.', '') . ' ' . $currency->value . ').'],
            ]);
        }
    }
}