<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\LedgerEntry;
use App\Models\Payment;
use App\Models\Payout;
use Carbon\CarbonInterface;

/**
 * Ce qu'AStore gagne réellement, après les frais qu'elle prend en charge.
 *
 * Le compte « plateforme » du registre mélange trois choses : ce qui entre
 * (commissions, abonnements), les frais de passerelle qu'AStore absorbe, et
 * ce qu'elle dépense pour vendre (promotions, bonus livreurs). Les additionner
 * donne le net, mais ne dit pas d'où il vient. Ce service les sépare.
 *
 * Règle de construction : chaque écriture tombe dans exactement un poste, et
 * la somme des postes égale le solde du compte. Un type d'écriture inconnu va
 * dans « autres » plutôt que d'être ignoré : un rapport financier ne doit
 * jamais perdre de l'argent en route.
 */
class PlatformRevenue
{
    /** Frais du fournisseur de paiement, à la charge d'AStore. */
    public const GATEWAY_FEES = ['payment_fee', 'payout_fee'];

    /** Ce qu'AStore dépense pour attirer et garder ses clients. */
    public const COMMERCIAL_COSTS = ['promo_cost', 'delivery_pass_cost', 'driver_bonus'];

    /** Remboursements, livraisons ratées, colis perdus. */
    public const LOSSES = [
        'adjustment', 'adjustment_refund', 'failed_delivery_driver', 'lost_parcel_vendor',
    ];

    /**
     * Décomposition du revenu dans une devise, sur une période facultative.
     *
     * @return array<string, mixed>
     */
    public function breakdown(
        Currency $currency,
        ?CarbonInterface $from = null,
        ?CarbonInterface $to = null,
    ): array {
        $rows = LedgerEntry::query()->toBase()
            ->where('account', LedgerAccount::Platform->value)
            ->where('currency', $currency->value)
            ->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('created_at', '<=', $to))
            ->selectRaw('kind, SUM(amount) as total')
            ->groupBy('kind')
            ->get();

        $buckets = ['gross' => 0.0, 'gatewayFees' => 0.0, 'commercialCosts' => 0.0, 'losses' => 0.0, 'other' => 0.0];
        $byKind = [];

        foreach ($rows as $row) {
            $amount = (float) $row->total;
            $byKind[$row->kind] = round($amount, 2);
            $buckets[$this->bucketOf($row->kind, $amount)] += $amount;
        }

        $net = array_sum($buckets);

        return [
            // Ce qui entre : commissions, frais de service, abonnements.
            'gross' => round($buckets['gross'], 2),
            // Négatifs, montrés tels quels pour qu'ils s'additionnent au net.
            'gatewayFees' => round($buckets['gatewayFees'], 2),
            'commercialCosts' => round($buckets['commercialCosts'], 2),
            'losses' => round($buckets['losses'], 2),
            'other' => round($buckets['other'], 2),
            'net' => round($net, 2),
            // Part du brut mangée par les frais de passerelle.
            'gatewayFeeRatio' => $buckets['gross'] > 0
                ? round(abs($buckets['gatewayFees']) / $buckets['gross'] * 100, 1)
                : null,
            'byKind' => $byKind,
            // Tant que les grilles des opérateurs ne sont pas confirmées, les
            // frais sont estimés et plutôt sous-estimés : le dire évite de
            // prendre une décision sur un chiffre cru exact.
            'feesAreEstimated' => $this->hasEstimatedFees($currency, $from, $to),
        ];
    }

    /** La décomposition pour chaque devise. */
    public function all(?CarbonInterface $from = null, ?CarbonInterface $to = null): array
    {
        return collect(Currency::cases())
            ->mapWithKeys(fn (Currency $c) => [$c->value => $this->breakdown($c, $from, $to)])
            ->all();
    }

    private function bucketOf(string $kind, float $amount): string
    {
        if (in_array($kind, self::GATEWAY_FEES, true)) return 'gatewayFees';
        if (in_array($kind, self::COMMERCIAL_COSTS, true)) return 'commercialCosts';
        if (in_array($kind, self::LOSSES, true)) return 'losses';

        // Un type inconnu : on le garde, du bon côté du compte.
        return $amount >= 0 ? 'gross' : 'other';
    }

    /** Au moins un frais calculé depuis la configuration, et non renvoyé par le fournisseur. */
    private function hasEstimatedFees(
        Currency $currency,
        ?CarbonInterface $from,
        ?CarbonInterface $to,
    ): bool {
        $window = fn ($query) => $query
            ->where('currency', $currency->value)
            ->where('fee_source', GatewayFeeService::ESTIMATED)
            ->where('fee_amount', '>', 0)
            ->when($from, fn ($q) => $q->where('completed_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('completed_at', '<=', $to));

        return $window(Payment::query())->exists() || $window(Payout::query())->exists();
    }
}
