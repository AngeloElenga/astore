<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Payout;

/**
 * Frais de passerelle pris en charge par AStore.
 *
 * Le client paie le prix affiché, le vendeur touche sa part entière et le
 * livreur garde 95 % de la livraison : les frais du fournisseur de paiement
 * sortent de la marge d'AStore. Ce service les chiffre pour qu'ils soient
 * enregistrés au registre, et que le revenu de la plateforme soit net.
 *
 * Deux origines possibles pour le chiffre :
 *
 * - `provider`  : le fournisseur a renvoyé le frais réellement prélevé.
 * - `estimated` : il a été calculé depuis les taux de `config/payment.php`.
 *
 * Tant que les grilles des opérateurs ne sont pas confirmées, les frais sont
 * estimés et sous-estimés. Le rapport financier l'affiche, pour qu'une
 * décision ne soit jamais prise sur un chiffre pris pour exact.
 */
class GatewayFeeService
{
    public const FROM_PROVIDER = 'provider';
    public const ESTIMATED = 'estimated';

    /**
     * Frais d'un encaissement, en centimes.
     *
     * @return array{cents: int, source: string}
     */
    public function forPayment(Payment $payment): array
    {
        $reported = $this->reportedFee($payment->provider_payload, $payment->currency->value);

        if ($reported !== null) {
            return ['cents' => $reported, 'source' => self::FROM_PROVIDER];
        }

        $rates = $this->rates($payment->provider);
        $percent = (float) ($rates['collection_percent'] ?? 0)
            + (float) ($rates['operator_percent'][$payment->operator->value] ?? 0);

        return [
            'cents' => $this->percentOf($payment->amount, $percent),
            'source' => self::ESTIMATED,
        ];
    }

    /**
     * Frais d'un versement vers un vendeur ou un livreur, en centimes.
     *
     * @return array{cents: int, source: string}
     */
    public function forPayout(Payout $payout): array
    {
        $rates = $this->rates(config('payment.gateway', 'fake'));
        $percent = (float) ($rates['payout_percent'] ?? 0)
            + (float) ($rates['operator_percent'][$payout->operator->value] ?? 0);

        return [
            'cents' => $this->percentOf($payout->amount, $percent),
            'source' => self::ESTIMATED,
        ];
    }

    /** Montant net encaissé après frais, en centimes. */
    public function netOf(Payment $payment, int $feeCents): int
    {
        return $this->cents($payment->amount) - $feeCents;
    }

    /**
     * Frais réellement prélevé, tel que le fournisseur le renvoie.
     *
     * pawaPay ne documente pas encore de champ de frais dans ses rappels, et
     * le format ne sera connu qu'avec l'accès au bac à sable. Plutôt que de
     * deviner un nom de champ — ce qui enregistrerait des chiffres faux en
     * silence — on ne lit que des clés explicites. Quand le format sera connu,
     * il n'y aura qu'à l'ajouter ici.
     */
    private function reportedFee(?array $payload, string $currency): ?int
    {
        if ($payload === null) {
            return null;
        }

        foreach ([['fee', 'amount'], ['fees', 'amount'], ['feeAmount']] as $path) {
            $value = $payload;
            foreach ($path as $key) {
                if (! is_array($value) || ! array_key_exists($key, $value)) {
                    $value = null;
                    break;
                }
                $value = $value[$key];
            }

            if (is_numeric($value)) {
                // Une devise différente de celle de la transaction ne peut pas
                // être additionnée telle quelle : on préfère l'estimation.
                $feeCurrency = $payload['fee']['currency'] ?? $payload['feeCurrency'] ?? $currency;
                if ($feeCurrency !== $currency) {
                    return null;
                }

                return $this->cents($value);
            }
        }

        return null;
    }

    /** @return array<string, mixed> */
    private function rates(string $provider): array
    {
        return config("payment.fees.$provider", config('payment.fees.fake', []));
    }

    private function percentOf(mixed $amount, float $percent): int
    {
        if ($percent <= 0) {
            return 0;
        }

        return (int) round($this->cents($amount) * $percent / 100);
    }

    private function cents(mixed $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
