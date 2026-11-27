<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\MobileOperator;
use App\Enums\PaymentStatus;
use App\Models\Address;
use App\Models\DeliveryPass;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Payments\PaymentGateway;
use App\Support\Communes;
use Illuminate\Support\Facades\DB;

/**
 * Abonnement livraison des clients : le client paie une période (semaine, mois, trimestre) et ses
 * livraisons ont une remise (pourcentage plafonné par course), dans la limite d'un nombre de livraisons.
 * La remise est payée par AStore : le livreur garde toujours sa part complète.
 */
class DeliveryPassService
{
    public const PERIODS = ['weekly' => 7, 'monthly' => 30, 'quarterly' => 91];

    public function __construct(
        private PlatformSettings $settings,
        private PaymentGateway $gateway,
        private LedgerService $ledger,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['delivery_pass'] ?? false);
    }

    public function rules(): array
    {
        return $this->settings->all()['delivery_pass'];
    }

    public function current(int $userId): ?DeliveryPass
    {
        return DeliveryPass::where('user_id', $userId)->where('status', DeliveryPass::ACTIVE)
            ->where('starts_at', '<=', now())->where('ends_at', '>', now())->latest('starts_at')->first();
    }

    /** Pendant la commande : l'abonnement en cours, s'il reste des livraisons et si l'adresse est couverte. */
    public function usableFor(User $client, Address $address): ?DeliveryPass
    {
        if (! $this->enabled()) {
            return null;
        }
        $pass = DeliveryPass::where('user_id', $client->id)->where('status', DeliveryPass::ACTIVE)
            ->where('starts_at', '<=', now())->where('ends_at', '>', now())->lockForUpdate()->latest('starts_at')->first();
        if (! $pass || $pass->remaining() <= 0) {
            return null;
        }

        $communes = (array) ($this->rules()['communes'] ?? []);
        if ($communes) {
            $commune = $address->commune ?? Communes::guessIn($address->city, $address->district, $address->street);
            if (! $commune || ! in_array($commune, $communes, true)) {
                return null;
            }
        }

        return $pass;
    }

    /** Remise d'une course (en centimes, dans la devise de la commande). */
    public function discountCents(DeliveryPass $pass, int $deliveryCents, Currency $currency): int
    {
        $byPercent = (int) round($deliveryCents * $pass->discount_percent / 100);
        $cap = (int) round(((float) ($pass->max_discount[$currency->value] ?? 0)) * 100);

        return max(0, min($byPercent, $cap, $deliveryCents));
    }

    /** Commande annulée : la livraison est rendue à l'abonnement. */
    public function orderCancelled(Order $order): void
    {
        if ($order->delivery_pass_id && (float) $order->pass_discount_amount > 0) {
            DeliveryPass::whereKey($order->delivery_pass_id)->where('deliveries_used', '>', 0)->decrement('deliveries_used');
        }
    }

    public function buy(User $client, string $period, Currency $currency, MobileOperator $operator, string $phone): DeliveryPass
    {
        abort_unless($this->enabled(), 422, 'L’abonnement livraison n’est pas encore ouvert.');
        abort_unless(isset(self::PERIODS[$period]), 422, 'Durée inconnue.');
        $rules = $this->rules();
        $price = (float) ($rules['prices'][$period][$currency->value] ?? 0);
        abort_if($price <= 0, 422, "Cette durée n'est pas proposée en ".($currency === Currency::Cdf ? 'francs' : 'dollars').'.');
        abort_if(DeliveryPass::where('user_id', $client->id)->where('status', DeliveryPass::PENDING)
            ->where('created_at', '>=', now()->subMinutes(10))->exists(), 409, 'Un paiement est déjà en cours : validez-le sur votre téléphone.');

        $current = $this->current($client->id);
        $start = $current ? $current->ends_at->copy() : now();   // à la suite de l'abonnement en cours

        [$pass, $payment] = DB::transaction(function () use ($client, $period, $currency, $price, $rules, $start, $operator, $phone) {
            $pass = DeliveryPass::create([
                'user_id' => $client->id, 'period' => $period, 'status' => DeliveryPass::PENDING,
                'currency' => $currency, 'amount' => $price,
                'discount_percent' => (int) $rules['discount_percent'], 'max_discount' => $rules['max_discount'],
                'max_deliveries' => (int) ($rules['deliveries'][$period] ?? 0),
                'starts_at' => $start, 'ends_at' => $start->copy()->addDays(self::PERIODS[$period]),
            ]);

            return [$pass, $pass->payments()->create([
                'provider' => $this->gateway->name(), 'operator' => $operator, 'phone' => $phone,
                'currency' => $currency, 'amount' => $price, 'status' => PaymentStatus::Pending,
            ])];
        });

        try {
            $result = $this->gateway->charge($payment);
        } catch (\Throwable $e) {
            report($e);
            $result = ['reference' => null, 'status' => 'failed', 'reason' => 'gateway_error'];
        }
        if ($result['status'] === 'failed') {
            $payment->update(['status' => PaymentStatus::Failed, 'failure_reason' => $result['reason'], 'completed_at' => now()]);
            $pass->update(['status' => DeliveryPass::FAILED]);
        } else {
            $payment->update(['provider_reference' => $result['reference']]);
        }

        return $pass->refresh()->load('payments');
    }

    public function applyPayment(Payment $payment, string $outcome, ?string $amount, ?string $currency, array $payload = []): Payment
    {
        return DB::transaction(function () use ($payment, $outcome, $amount, $currency, $payload) {
            $pass = DeliveryPass::with('user')->whereKey($payment->delivery_pass_id)->lockForUpdate()->firstOrFail();
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if ($payment->status !== PaymentStatus::Pending) {
                if ($outcome === 'succeeded' && in_array($payment->status, [PaymentStatus::Failed, PaymentStatus::Expired], true)) {
                    $payment->update(['status' => PaymentStatus::Review, 'failure_reason' => 'late_success', 'provider_payload' => $payload]);
                    $this->notifier->paymentToReview($payment);
                }

                return $payment;
            }

            if ($outcome === 'failed') {
                $payment->update(['status' => PaymentStatus::Failed, 'failure_reason' => $payload['reason'] ?? 'declined', 'completed_at' => now(), 'provider_payload' => $payload]);
                $pass->update(['status' => DeliveryPass::FAILED]);

                return $payment;
            }

            $amountOk = ($amount === null || (int) round((float) $amount * 100) === (int) round((float) $payment->amount * 100))
                && ($currency === null || $currency === $payment->currency->value);
            if (! $amountOk || $pass->status !== DeliveryPass::PENDING) {
                $payment->update(['status' => PaymentStatus::Review, 'failure_reason' => $amountOk ? 'late_success' : 'amount_mismatch', 'completed_at' => now(), 'provider_payload' => $payload]);
                $this->notifier->paymentToReview($payment);

                return $payment;
            }

            $payment->update(['status' => PaymentStatus::Succeeded, 'completed_at' => now(), 'provider_payload' => $payload]);
            $this->ledger->add(LedgerAccount::Platform, null, $payment->currency, (int) round((float) $payment->amount * 100), 'delivery_pass',
                note: "Abonnement livraison ({$pass->period})");

            // Payé après la date de début prévue : l'abonnement part de maintenant
            if ($pass->starts_at->isPast() && ! $this->current($pass->user_id)) {
                $pass->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(self::PERIODS[$pass->period])]);
            }
            $pass->forceFill(['status' => DeliveryPass::ACTIVE])->save();

            $this->notifier->notify($pass->user, 'pass.active', 'Abonnement livraison activé',
                "{$pass->max_deliveries} livraisons à -{$pass->discount_percent} % jusqu'au ".$pass->ends_at->timezone('Africa/Kinshasa')->format('d/m/Y').'. La remise s’applique toute seule à la commande.');

            return $payment;
        });
    }

    /** Fin des abonnements et rappel 3 jours avant. */
    public function expire(): int
    {
        $n = DeliveryPass::where('status', DeliveryPass::ACTIVE)->where('ends_at', '<=', now())->update(['status' => DeliveryPass::EXPIRED]);

        DeliveryPass::with('user')->where('status', DeliveryPass::ACTIVE)->whereNull('reminded_at')
            ->whereBetween('ends_at', [now(), now()->addDays(3)])->get()
            ->each(function (DeliveryPass $p) {
                $p->forceFill(['reminded_at' => now()])->save();
                if (DeliveryPass::where('user_id', $p->user_id)->where('status', DeliveryPass::ACTIVE)->where('starts_at', '>=', $p->ends_at)->exists()) {
                    return;
                }
                $this->notifier->notify($p->user, 'pass.reminder', 'Votre abonnement livraison se termine bientôt',
                    'Il prend fin le '.$p->ends_at->timezone('Africa/Kinshasa')->format('d/m/Y').'. Renouvelez-le pour garder vos livraisons à prix réduit.');
            });

        DeliveryPass::where('status', DeliveryPass::PENDING)->where('created_at', '<=', now()->subHours(2))->get()
            ->each(function (DeliveryPass $p) {
                $p->payments()->where('status', PaymentStatus::Pending->value)->update(['status' => PaymentStatus::Expired->value, 'completed_at' => now()]);
                $p->update(['status' => DeliveryPass::FAILED]);
            });

        return $n;
    }

    public function summary(User $client): array
    {
        $rules = $this->rules();
        $pending = DeliveryPass::with('payments')->where('user_id', $client->id)->where('status', DeliveryPass::PENDING)
            ->where('created_at', '>=', now()->subHours(2))->latest('id')->first();

        return [
            'enabled' => $this->enabled(),
            'current' => $this->current($client->id)?->toApi(),
            'next' => DeliveryPass::where('user_id', $client->id)->where('status', DeliveryPass::ACTIVE)->where('starts_at', '>', now())->orderBy('starts_at')->first()?->toApi(),
            'pending' => $pending?->toApi(),
            'offer' => [
                'prices' => $rules['prices'],
                'deliveries' => $rules['deliveries'],
                'discountPercent' => (int) $rules['discount_percent'],
                'maxDiscount' => $rules['max_discount'],
                'communes' => array_values((array) ($rules['communes'] ?? [])),
            ],
            'history' => DeliveryPass::where('user_id', $client->id)->whereIn('status', [DeliveryPass::ACTIVE, DeliveryPass::EXPIRED])
                ->latest('id')->limit(10)->get()->map->toApi()->all(),
        ];
    }
}
