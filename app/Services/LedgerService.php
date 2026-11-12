<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\LedgerEntry;
use App\Models\Order;
use Carbon\CarbonInterface;

class LedgerService
{
    /** Ajoute une ligne au registre. Montant en centimes (positif = crédit). */
    public function add(
        LedgerAccount $account,
        ?int $userId,
        Currency $currency,
        int $cents,
        string $kind,
        ?Order $order = null,
        ?string $payoutId = null,
        bool $available = true,
        ?string $note = null,
        ?CarbonInterface $availableAt = null, // NOUVEAU : l'argent devient retirable à cette heure
    ): ?LedgerEntry {
        if ($cents === 0) {
            return null;
        }

        return LedgerEntry::create([
            'account'      => $account,
            'user_id'      => $userId,
            'currency'     => $currency,
            'amount'       => number_format($cents / 100, 2, '.', ''),
            'kind'         => $kind,
            'order_id'     => $order?->id,
            'payout_id'    => $payoutId,
            'available_at' => $available ? ($availableAt ?? now()) : null,
            'note'         => $note,
        ]);
    }

    /** Solde en centimes d'un compte. availableOnly : seulement ce qui est retirable. */
    public function balance(LedgerAccount $account, ?int $userId, Currency $currency, bool $availableOnly = false): int
    {
        $query = LedgerEntry::query()
            ->where('account', $account->value)
            ->where('currency', $currency->value)
            ->when(
                $userId !== null,
                fn ($q) => $q->where('user_id', $userId),
                fn ($q) => $q->whereNull('user_id')
            );

        if ($availableOnly) {
            $query->whereNotNull('available_at')->where('available_at', '<=', now());
        }

        return (int) round(((float) $query->sum('amount')) * 100);
    }

    /** Total d'un type de compte, tous utilisateurs confondus. */
    public function total(LedgerAccount $account, Currency $currency): int
    {
        return (int) round(((float) LedgerEntry::where('account', $account->value)
            ->where('currency', $currency->value)
            ->sum('amount')) * 100);
    }
}