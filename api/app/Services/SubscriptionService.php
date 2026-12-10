<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\MobileOperator;
use App\Enums\PaymentStatus;
use App\Models\Payment;
use App\Models\Product;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\VendorStaff;
use App\Models\VendorSubscription;
use App\Payments\PaymentGateway;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Abonnements des boutiques : formules (Gratuit, Starter, Pro, Premium), essai gratuit, paiement par le
 * portefeuille AStore ou par mobile money, renouvellement automatique, et retour au Gratuit à l'échéance.
 *
 * Chaque formule a sa commission sur les ventes, ses limites (produits, employés) et ses fonctionnalités.
 * Interrupteur « subscriptions » éteint : tout le monde a tout, avec la commission générale des Paramètres.
 */
class SubscriptionService
{
    /** @var array<int, ?SubscriptionPlan> formule de chaque boutique, le temps d'une requête */
    private array $memo = [];

    private ?int $memoFor = null;

    private ?Collection $plans = null;

    public function __construct(
        private PlatformSettings $settings,
        private LedgerService $ledger,
        private PaymentGateway $gateway,
        private Notifier $notifier,
    ) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['subscriptions'] ?? false);
    }

    /** @return Collection<int, SubscriptionPlan> */
    public function plans(): Collection
    {
        $this->fresh();

        return $this->plans ??= SubscriptionPlan::orderBy('position')->get();
    }

    public function freePlan(): SubscriptionPlan
    {
        return $this->plans()->firstWhere('code', SubscriptionPlan::FREE)
            ?? $this->plans()->sortBy('position')->first();
    }

    /** La période en cours (essai ou payée), s'il y en a une. */
    public function current(int $vendorId): ?VendorSubscription
    {
        return VendorSubscription::with('plan')
            ->where('vendor_id', $vendorId)
            ->whereIn('status', VendorSubscription::CURRENT)
            ->where('starts_at', '<=', now())
            ->where('ends_at', '>', now())
            ->latest('starts_at')
            ->first();
    }

    /** Formule appliquée à la boutique (null : abonnements désactivés, aucune limite). */
    public function planFor(int $vendorId): ?SubscriptionPlan
    {
        if (! $this->enabled()) {
            return null;
        }
        $this->fresh();

        if (! array_key_exists($vendorId, $this->memo)) {
            $this->memo[$vendorId] = $this->current($vendorId)?->plan ?? $this->freePlan();
        }

        return $this->memo[$vendorId];
    }

    /** Commission de la boutique sur ses ventes, en %. */
    public function commissionPercent(int $vendorId, ?array $settings = null): float
    {
        $plan = $this->planFor($vendorId);

        return $plan ? (float) $plan->commission_percent : (float) ($settings ?? $this->settings->all())['fees']['vendor_percent'];
    }

    public function allows(int $vendorId, string $feature): bool
    {
        $plan = $this->planFor($vendorId);

        return $plan === null || $plan->allows($feature);
    }

    public function limit(int $vendorId, string $key): ?int
    {
        return $this->planFor($vendorId)?->limit($key);
    }

    /** Refuse l'action si la formule ne l'inclut pas, avec le nom de la formule qui l'inclut. */
    public function assertAllows(int $vendorId, string $feature): void
    {
        if ($this->allows($vendorId, $feature)) {
            return;
        }

        $label = SubscriptionPlan::FEATURES[$feature] ?? $feature;
        $plan = $this->plans()->where('is_active', true)->first(fn (SubscriptionPlan $p) => $p->allows($feature));

        $this->deny("« {$label} » n'est pas inclus dans votre formule".($plan ? " : passez à la formule {$plan->name}." : '.'), $plan?->code);
    }

    /** Mettre (ou remettre) un produit en vente : dans la limite de la formule. */
    public function assertCanActivateProduct(int $vendorId, ?int $exceptProductId = null): void
    {
        $max = $this->limit($vendorId, 'max_products');
        if ($max === null) {
            return;
        }

        $active = Product::where('vendor_id', $vendorId)->where('is_active', true)
            ->when($exceptProductId, fn ($q) => $q->where('id', '!=', $exceptProductId))->count();

        if ($active >= $max) {
            $next = $this->plans()->where('is_active', true)
                ->first(fn (SubscriptionPlan $p) => $p->limit('max_products') === null || $p->limit('max_products') > $max);
            $this->deny("Votre formule permet {$max} produits en vente. Désactivez-en un"
                .($next ? " ou passez à la formule {$next->name}." : '.'), $next?->code);
        }
    }

    public function assertCanAddStaff(int $vendorId): void
    {
        $max = $this->limit($vendorId, 'max_staff');
        if ($max === null) {
            return;
        }

        if (VendorStaff::where('vendor_id', $vendorId)->where('is_active', true)->count() >= $max) {
            $next = $this->plans()->where('is_active', true)
                ->first(fn (SubscriptionPlan $p) => $p->limit('max_staff') === null || $p->limit('max_staff') > $max);
            $this->deny($max === 0
                ? 'Les employés sont inclus à partir de la formule '.($next?->name ?? 'supérieure').'.'
                : "Votre formule permet {$max} employé(s)".($next ? " : passez à la formule {$next->name}." : '.'), $next?->code);
        }
    }

    // ─── Ce que voit la boutique ──────────────────────────────────

    public function summary(User $vendor): array
    {
        $current = $this->current($vendor->id);
        $plan = $this->planFor($vendor->id) ?? $this->freePlan();
        $next = VendorSubscription::with('plan')->where('vendor_id', $vendor->id)->where('status', VendorSubscription::ACTIVE)
            ->where('starts_at', '>', now())->orderBy('starts_at')->first();
        $pending = VendorSubscription::with(['plan', 'payments'])->where('vendor_id', $vendor->id)->where('status', VendorSubscription::PENDING)
            ->where('created_at', '>=', now()->subHours(2))->latest('id')->first();

        return [
            'enabled' => $this->enabled(),
            'plan' => $plan->toApi(),
            'current' => $current?->toApi(),
            'next' => $next?->toApi(),
            'pending' => $pending?->toApi(),
            'trialAvailable' => $this->trialAvailable($vendor),
            'usage' => [
                'products' => Product::where('vendor_id', $vendor->id)->where('is_active', true)->count(),
                'hidden' => Product::where('vendor_id', $vendor->id)->whereNotNull('plan_hidden_at')->count(),
                'staff' => VendorStaff::where('vendor_id', $vendor->id)->where('is_active', true)->count(),
            ],
            'wallet' => collect(Currency::cases())->mapWithKeys(fn (Currency $c) => [
                $c->value => $this->ledger->balance(LedgerAccount::Vendor, $vendor->id, $c, true) / 100,
            ])->all(),
            'plans' => $this->plans()->where('is_active', true)->values()->map->toApi()->all(),
            'history' => VendorSubscription::with('plan')->where('vendor_id', $vendor->id)
                ->whereIn('status', [VendorSubscription::TRIAL, VendorSubscription::ACTIVE, VendorSubscription::EXPIRED, VendorSubscription::REPLACED])
                ->latest('id')->limit(20)->get()->map->toApi()->all(),
        ];
    }

    public function trialAvailable(User $vendor): bool
    {
        return $vendor->vendorProfile?->trial_used_at === null
            && ! VendorSubscription::where('vendor_id', $vendor->id)->where('method', 'trial')->exists();
    }

    // ─── Essai, souscription, paiement ────────────────────────────

    public function startTrial(User $vendor, SubscriptionPlan $plan): VendorSubscription
    {
        $this->assertOpen($plan);
        abort_if($plan->trial_days <= 0, 422, "La formule {$plan->name} n'a pas d'essai gratuit.");
        abort_unless($this->trialAvailable($vendor), 422, "Vous avez déjà profité de l'essai gratuit.");
        abort_if($this->current($vendor->id) !== null, 422, "Vous avez déjà une formule en cours : l'essai est réservé aux nouvelles boutiques.");

        $sub = DB::transaction(function () use ($vendor, $plan) {
            $vendor->vendorProfile?->forceFill(['trial_used_at' => now()])->save();

            return VendorSubscription::create([
                'vendor_id' => $vendor->id, 'plan_id' => $plan->id, 'status' => VendorSubscription::TRIAL,
                'method' => 'trial', 'auto_renew' => false, 'starts_at' => now(), 'ends_at' => now()->addDays($plan->trial_days),
            ]);
        });

        $this->afterChange($vendor->id);
        $this->notifier->notify($vendor, 'subscription.trial', "Essai gratuit de la formule {$plan->name}",
            "Profitez de toutes les fonctions {$plan->name} pendant {$plan->trial_days} jours, jusqu'au {$sub->ends_at->timezone('Africa/Kinshasa')->format('d/m/Y')}. "
                .'Ensuite, vous revenez à la formule Gratuit, sauf si vous choisissez une formule payante.');

        return $sub->load('plan');
    }

    /**
     * Choisir une formule payante, pour une semaine, un mois ou un an.
     * Même formule : la nouvelle période commence à la fin de l'actuelle. Autre formule : elle commence tout
     * de suite, et le temps payé non utilisé de l'ancienne est déduit du prix.
     */
    public function subscribe(User $vendor, SubscriptionPlan $plan, string $period, Currency $currency, string $method,
        ?MobileOperator $operator = null, ?string $phone = null): VendorSubscription
    {
        $this->assertOpen($plan);
        abort_if($plan->isFree(), 422, "La formule Gratuit n'a rien à payer : arrêtez simplement le renouvellement de votre formule.");
        abort_unless(isset(SubscriptionPlan::PERIODS[$period]), 422, 'Durée inconnue.');
        $price = $plan->price($period, $currency->value);
        abort_if($price === null, 422, "Cette durée n'est pas proposée en ".($currency === Currency::Cdf ? 'francs' : 'dollars').'.');

        $current = $this->current($vendor->id);
        $renewal = $current && (int) $current->plan_id === (int) $plan->id && $current->status === VendorSubscription::ACTIVE;
        abort_if($renewal && VendorSubscription::where('vendor_id', $vendor->id)->where('status', VendorSubscription::ACTIVE)
            ->where('starts_at', '>', now())->exists(), 422, 'La période suivante est déjà payée.');

        $credit = $renewal ? 0.0 : $this->unusedCredit($current, $currency);
        $amount = round(max(0, $price - $credit), $currency === Currency::Cdf ? 0 : 2);
        $startAt = $renewal ? $current->ends_at->copy() : now();

        $base = [
            'vendor_id' => $vendor->id, 'plan_id' => $plan->id, 'period' => $period, 'currency' => $currency,
            'amount' => $amount, 'credit' => min($credit, $price), 'auto_renew' => true,
            'starts_at' => $startAt, 'ends_at' => $startAt->copy()->addDays(SubscriptionPlan::PERIODS[$period]),
        ];

        // Rien à payer (le reste de l'ancienne formule couvre tout) ou paiement par le portefeuille : tout de suite
        if ($amount <= 0 || $method === 'wallet') {
            $sub = DB::transaction(function () use ($vendor, $base, $amount, $currency, $method) {
                // Verrou sur le vendeur : deux paiements en même temps ne peuvent pas vider deux fois le portefeuille
                User::whereKey($vendor->id)->lockForUpdate()->first();
                $cents = (int) round($amount * 100);
                if ($cents > 0 && $this->ledger->balance(LedgerAccount::Vendor, $vendor->id, $currency, true) < $cents) {
                    abort(422, 'Solde du portefeuille insuffisant : payez par mobile money, ou attendez vos prochaines ventes.');
                }

                $sub = VendorSubscription::create($base + ['status' => VendorSubscription::PENDING, 'method' => $amount > 0 ? $method : 'credit']);
                $sub->setRelation('plan', SubscriptionPlan::find($base['plan_id']));
                $this->charge($sub, $cents, 'wallet');

                return $this->activate($sub);
            });

            return $sub->load('plan');
        }

        abort_unless($operator && $phone, 422, 'Choisissez l’opérateur et le numéro qui paie.');
        abort_if(VendorSubscription::where('vendor_id', $vendor->id)->where('status', VendorSubscription::PENDING)
            ->where('created_at', '>=', now()->subMinutes(10))->exists(), 409, 'Un paiement est déjà en cours : validez-le sur votre téléphone.');

        [$sub, $payment] = DB::transaction(function () use ($base, $operator, $phone, $amount, $currency) {
            $sub = VendorSubscription::create($base + ['status' => VendorSubscription::PENDING, 'method' => 'mobile_money']);

            return [$sub, $sub->payments()->create([
                'provider' => $this->gateway->name(), 'operator' => $operator, 'phone' => $phone,
                'currency' => $currency, 'amount' => $amount, 'status' => PaymentStatus::Pending,
            ])];
        });

        // Appel au fournisseur hors transaction (il peut être lent)
        try {
            $result = $this->gateway->charge($payment);
        } catch (\Throwable $e) {
            report($e);
            $result = ['reference' => null, 'status' => 'failed', 'reason' => 'gateway_error'];
        }

        if ($result['status'] === 'failed') {
            $payment->update(['status' => PaymentStatus::Failed, 'failure_reason' => $result['reason'], 'completed_at' => now()]);
            $sub->update(['status' => VendorSubscription::FAILED]);
        } else {
            $payment->update(['provider_reference' => $result['reference']]);
        }

        return $sub->refresh()->load(['plan', 'payments']);
    }

    /** Résultat d'un paiement mobile money d'abonnement (rappel du fournisseur, rapprochement ou simulateur). */
    public function applyPayment(Payment $payment, string $outcome, ?string $amount, ?string $currency, array $payload = []): Payment
    {
        return DB::transaction(function () use ($payment, $outcome, $amount, $currency, $payload) {
            $sub = VendorSubscription::with(['plan', 'vendor'])->whereKey($payment->vendor_subscription_id)->lockForUpdate()->firstOrFail();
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
                $sub->update(['status' => VendorSubscription::FAILED]);
                $this->notifier->notify($sub->vendor, 'subscription.failed', 'Paiement de l’abonnement non abouti',
                    'Le paiement mobile money n’a pas été validé. Réessayez depuis la page Abonnement, ou payez avec votre portefeuille.');

                return $payment;
            }

            $amountOk = ($amount === null || (int) round((float) $amount * 100) === (int) round((float) $payment->amount * 100))
                && ($currency === null || $currency === $payment->currency->value);
            if (! $amountOk || $sub->status !== VendorSubscription::PENDING) {
                $payment->update(['status' => PaymentStatus::Review, 'failure_reason' => $amountOk ? 'late_success' : 'amount_mismatch', 'completed_at' => now(), 'provider_payload' => $payload]);
                $this->notifier->paymentToReview($payment);

                return $payment;
            }

            $payment->update(['status' => PaymentStatus::Succeeded, 'completed_at' => now(), 'provider_payload' => $payload]);
            $this->charge($sub, (int) round((float) $payment->amount * 100), 'mobile_money');

            // Payée après coup : une nouvelle formule (ou une période dont le début est passé) part de maintenant
            if ($sub->starts_at->isPast()) {
                $current = $this->current($sub->vendor_id);
                if (! $current || (int) $current->plan_id !== (int) $sub->plan_id) {
                    $sub->forceFill(['starts_at' => now(), 'ends_at' => now()->addDays(SubscriptionPlan::PERIODS[$sub->period])]);
                }
            }
            $this->activate($sub);

            return $payment;
        });
    }

    public function setAutoRenew(User $vendor, bool $on): VendorSubscription
    {
        $current = $this->current($vendor->id);
        abort_unless($current && $current->status === VendorSubscription::ACTIVE, 422, 'Aucune formule payante en cours.');
        $current->update(['auto_renew' => $on]);

        return $current->load('plan');
    }

    /** L'équipe offre ou prolonge une formule (geste commercial, partenariat, compensation). */
    public function grant(User $admin, User $vendor, SubscriptionPlan $plan, int $days, ?string $note): VendorSubscription
    {
        abort_if($plan->isFree(), 422, 'Choisissez une formule payante.');
        $current = $this->current($vendor->id);
        $start = $current && (int) $current->plan_id === (int) $plan->id ? $current->ends_at->copy() : now();

        $sub = DB::transaction(function () use ($admin, $vendor, $plan, $days, $note, $start) {
            $sub = VendorSubscription::create([
                'vendor_id' => $vendor->id, 'plan_id' => $plan->id, 'status' => VendorSubscription::PENDING,
                'method' => 'admin', 'auto_renew' => false, 'granted_by' => $admin->id, 'note' => $note,
                'starts_at' => $start, 'ends_at' => $start->copy()->addDays($days),
            ]);

            return $this->activate($sub);
        });

        return $sub->load('plan');
    }

    // ─── Tâche planifiée : rappels, renouvellements, échéances ────

    public function renew(): array
    {
        $stats = ['reminded' => 0, 'renewed' => 0, 'expired' => 0];

        if (! $this->enabled()) {
            // Abonnements coupés : plus aucune limite, les produits masqués reviennent en vente
            Product::whereNotNull('plan_hidden_at')->pluck('vendor_id')->unique()->each(fn ($id) => $this->enforceLimits((int) $id));

            return $stats;
        }

        // Rappel 3 jours avant la fin (si rien ne prend le relais)
        VendorSubscription::with(['plan', 'vendor'])->whereIn('status', VendorSubscription::CURRENT)
            ->whereNull('reminded_at')->whereBetween('ends_at', [now(), now()->addDays(3)])->get()
            ->each(function (VendorSubscription $sub) use (&$stats) {
                $sub->forceFill(['reminded_at' => now()])->save();
                if ($this->hasNext($sub)) {
                    return;
                }
                $auto = $sub->status === VendorSubscription::ACTIVE && $sub->auto_renew;
                $this->notifier->notify($sub->vendor, 'subscription.reminder', "Votre formule {$sub->plan->name} se termine bientôt",
                    "Elle prend fin le {$sub->ends_at->timezone('Africa/Kinshasa')->format('d/m/Y à H\hi')}. "
                        .($auto
                            ? 'Elle sera renouvelée avec votre portefeuille s’il est suffisant ; sinon, payez par mobile money depuis la page Abonnement.'
                            : 'Choisissez une formule pour garder vos avantages ; sinon, vous revenez à la formule Gratuit.'));
                $stats['reminded']++;
            });

        // Échéances
        VendorSubscription::whereIn('status', VendorSubscription::CURRENT)
            ->where('ends_at', '<=', now())->orderBy('ends_at')->limit(500)->pluck('id')
            ->each(function (int $id) use (&$stats) {
                DB::transaction(function () use ($id, &$stats) {
                    $sub = VendorSubscription::with(['plan', 'vendor'])->whereKey($id)->lockForUpdate()->first();
                    if (! $sub || ! in_array($sub->status, VendorSubscription::CURRENT, true)) {
                        return;
                    }
                    $wasPaid = $sub->status === VendorSubscription::ACTIVE && $sub->method !== 'trial';
                    $sub->update(['status' => VendorSubscription::EXPIRED]);

                    if ($this->hasNext($sub)) {
                        return;   // la période suivante est déjà payée
                    }

                    // Renouvellement automatique avec le portefeuille
                    if ($wasPaid && $sub->auto_renew && $sub->period && $sub->currency && $sub->plan->is_active
                        && ($price = $sub->plan->price($sub->period, $sub->currency->value)) !== null) {
                        $cents = (int) round($price * 100);
                        User::whereKey($sub->vendor_id)->lockForUpdate()->first();
                        if ($this->ledger->balance(LedgerAccount::Vendor, $sub->vendor_id, $sub->currency, true) >= $cents) {
                            $next = VendorSubscription::create([
                                'vendor_id' => $sub->vendor_id, 'plan_id' => $sub->plan_id, 'period' => $sub->period,
                                'currency' => $sub->currency, 'amount' => $price, 'method' => 'wallet', 'auto_renew' => true,
                                'status' => VendorSubscription::PENDING, 'starts_at' => now(),
                                'ends_at' => now()->addDays(SubscriptionPlan::PERIODS[$sub->period]),
                            ]);
                            $next->setRelation('plan', $sub->plan);
                            $this->charge($next, $cents, 'wallet');
                            $this->activate($next, renewed: true);
                            $stats['renewed']++;

                            return;
                        }
                    }

                    $this->afterChange($sub->vendor_id);
                    $free = $this->freePlan();
                    $this->notifier->notify($sub->vendor, 'subscription.expired',
                        $sub->method === 'trial' ? 'Fin de votre essai gratuit' : "Votre formule {$sub->plan->name} est terminée",
                        "Votre boutique continue avec la formule {$free->name} (commission de ".$this->percent($free->commission_percent).' %). '
                            .'Les produits au-delà de sa limite sont masqués, pas supprimés : ils reviennent dès que vous choisissez une formule.');
                    $stats['expired']++;
                });
            });

        // Paiements mobile money jamais validés : la demande est abandonnée
        VendorSubscription::where('status', VendorSubscription::PENDING)->where('method', 'mobile_money')
            ->where('created_at', '<=', now()->subHours(2))->get()
            ->each(function (VendorSubscription $sub) {
                $sub->payments()->where('status', PaymentStatus::Pending->value)->update(['status' => PaymentStatus::Expired->value, 'completed_at' => now()]);
                $sub->update(['status' => VendorSubscription::FAILED]);
            });

        return $stats;
    }

    /**
     * Applique les limites de la formule : produits en trop masqués (les plus récents d'abord), ou remis en
     * vente quand la formule le permet à nouveau ; employés en trop désactivés.
     */
    public function enforceLimits(int $vendorId): void
    {
        $this->memo = [];
        $max = $this->limit($vendorId, 'max_products');

        $active = Product::where('vendor_id', $vendorId)->where('is_active', true)->count();
        if ($max !== null && $active > $max) {
            Product::where('vendor_id', $vendorId)->where('is_active', true)->orderByDesc('created_at')->orderByDesc('id')
                ->limit($active - $max)->get()
                ->each(fn (Product $p) => $p->forceFill(['is_active' => false, 'plan_hidden_at' => now()])->save());
        } else {
            $room = $max === null ? 10000 : $max - $active;
            if ($room > 0) {
                Product::where('vendor_id', $vendorId)->whereNotNull('plan_hidden_at')->orderBy('created_at')->orderBy('id')
                    ->limit($room)->get()
                    ->each(fn (Product $p) => $p->forceFill(['is_active' => true, 'plan_hidden_at' => null])->save());
            }
        }

        $maxStaff = $this->limit($vendorId, 'max_staff');
        if ($maxStaff !== null) {
            $staff = VendorStaff::where('vendor_id', $vendorId)->where('is_active', true)->orderByDesc('id')->get();
            $staff->take(max(0, $staff->count() - $maxStaff))->each(fn (VendorStaff $s) => $s->update(['is_active' => false]));
        }
    }

    // ─── Interne ──────────────────────────────────────────────────

    /** Encaissement : le portefeuille de la boutique (s'il paie avec) et les revenus AStore. */
    private function charge(VendorSubscription $sub, int $cents, string $source): void
    {
        if ($cents <= 0) {
            return;
        }
        $note = 'Abonnement '.($sub->plan?->name ?? '')." ({$sub->period})";
        if ($source === 'wallet') {
            $this->ledger->add(LedgerAccount::Vendor, $sub->vendor_id, $sub->currency, -$cents, 'subscription', note: $note);
        }
        $this->ledger->add(LedgerAccount::Platform, null, $sub->currency, $cents, 'subscription', note: $note);
    }

    /** La période payée devient active ; une autre formule en cours est remplacée. */
    private function activate(VendorSubscription $sub, bool $renewed = false): VendorSubscription
    {
        $startsNow = $sub->starts_at === null || $sub->starts_at->lte(now());
        if ($startsNow) {
            VendorSubscription::where('vendor_id', $sub->vendor_id)->where('id', '!=', $sub->id)
                ->whereIn('status', VendorSubscription::CURRENT)->where('ends_at', '>', now())
                ->where('starts_at', '<=', now())
                ->update(['status' => VendorSubscription::REPLACED, 'ends_at' => now()]);
        }

        $sub->forceFill(['status' => VendorSubscription::ACTIVE])->save();
        $sub->loadMissing(['plan', 'vendor']);
        $this->afterChange($sub->vendor_id);

        $until = $sub->ends_at->timezone('Africa/Kinshasa')->format('d/m/Y');
        $this->notifier->notify($sub->vendor, $renewed ? 'subscription.renewed' : 'subscription.active',
            $renewed ? "Formule {$sub->plan->name} renouvelée" : "Formule {$sub->plan->name} activée",
            ($startsNow ? "Votre boutique profite de la formule {$sub->plan->name} jusqu'au {$until}" : "La période suivante est payée : elle va jusqu'au {$until}")
                .' (commission de '.$this->percent($sub->plan->commission_percent).' % sur vos ventes).');

        return $sub;
    }

    private function afterChange(int $vendorId): void
    {
        $this->memo = [];
        $this->enforceLimits($vendorId);
    }

    private function hasNext(VendorSubscription $sub): bool
    {
        return VendorSubscription::where('vendor_id', $sub->vendor_id)->where('id', '!=', $sub->id)
            ->where('status', VendorSubscription::ACTIVE)->where('ends_at', '>', now())->exists();
    }

    /** Ce qui reste de la période payée en cours (même devise), déduit du prix de la nouvelle formule. */
    private function unusedCredit(?VendorSubscription $current, Currency $currency): float
    {
        if (! $current || $current->status !== VendorSubscription::ACTIVE || $current->currency !== $currency
            || ((float) $current->amount + (float) $current->credit) <= 0) {
            return 0.0;
        }
        $total = max(1, $current->starts_at->diffInSeconds($current->ends_at));
        $left = max(0, now()->diffInSeconds($current->ends_at, false));

        return round(((float) $current->amount + (float) $current->credit) * $left / $total, 2);
    }

    private function assertOpen(SubscriptionPlan $plan): void
    {
        abort_unless($this->enabled(), 422, 'Les abonnements ne sont pas encore ouverts.');
        abort_unless($plan->is_active, 422, "La formule {$plan->name} n'est plus proposée.");
    }

    private function deny(string $message, ?string $plan): never
    {
        throw new HttpResponseException(response()->json(['code' => 'plan_required', 'message' => $message, 'plan' => $plan], 403));
    }

    private function percent(float $value): string
    {
        return rtrim(rtrim(number_format($value, 2, ',', ''), '0'), ',');
    }

    private function fresh(): void
    {
        $request = app()->bound('request') ? spl_object_id(app('request')) : 0;
        if ($this->memoFor !== $request) {
            $this->memo = [];
            $this->plans = null;
            $this->memoFor = $request;
        }
    }
}
