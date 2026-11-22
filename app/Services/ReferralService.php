<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\PromoCode;
use App\Models\ReferralReward;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Parrainage :
 *  1. le client partage son code (lien /inscription?parrain=CODE) ;
 *  2. le filleul qui s'inscrit avec reçoit un bon de bienvenue (1re commande) ;
 *  3. quand la 1re commande du filleul est LIVRÉE, le parrain reçoit son bon.
 * Garde-fous : pas soi-même, pas le même numéro, pas la même adresse de livraison, plafond mensuel.
 */
class ReferralService
{
    public function __construct(private PlatformSettings $settings, private Notifier $notifier) {}

    public function enabled(): bool
    {
        return (bool) ($this->settings->all()['features']['referral'] ?? false);
    }

    private function rules(): array
    {
        return $this->settings->all()['referral'];
    }

    /** Le code de la personne (créé au premier besoin). */
    public function codeFor(User $user): string
    {
        if ($user->referral_code) {
            return $user->referral_code;
        }

        $base = Str::upper(Str::limit(preg_replace('/[^A-Za-z]/', '', Str::ascii($user->name)) ?: 'AMI', 4, ''));
        do {
            $code = $base . Str::upper(Str::random(4));
            $code = strtr($code, ['0' => 'X', 'O' => 'Y', 'I' => 'Z', 'L' => 'K']);   // pas de caractères qui se confondent
        } while (User::where('referral_code', $code)->exists());

        $user->forceFill(['referral_code' => $code])->save();

        return $code;
    }

    /** À l'inscription (classique ou express) : rattache le filleul et lui offre son bon de bienvenue. */
    public function attach(User $referee, ?string $code): void
    {
        if (! $this->enabled() || ! filled($code) || $referee->referred_by) {
            return;
        }

        $referrer = User::where('referral_code', Str::upper(trim($code)))->where('is_active', true)->first();

        if (! $referrer || $referrer->id === $referee->id
            || ($referee->phone && $referrer->phone === $referee->phone)
            || ReferralReward::where('referee_id', $referee->id)->exists()
            || Order::where('client_id', $referee->id)->where('status', '!=', OrderStatus::Annulee->value)->exists()) {
            return;   // code inconnu, auto-parrainage ou client déjà actif : rien, sans bruit
        }

        DB::transaction(function () use ($referee, $referrer) {
            $referee->forceFill(['referred_by' => $referrer->id])->save();
            $welcome = $this->personalCode($referee, $referrer, 'BIENV', $this->rules()['referee_discount'], true);

            ReferralReward::create(['referrer_id' => $referrer->id, 'referee_id' => $referee->id, 'welcome_code_id' => $welcome?->id]);
        });

        $referee->refresh();
        $rules = $this->rules();
        $this->notifier->notify($referee, 'referral.welcome', 'Bienvenue ! Un bon vous attend',
            "{$referrer->name} vous a invité : {$this->amount($rules['referee_discount'])} offerts sur votre première commande (dès {$this->amount($rules['min_order'])} d’articles).",
            []);
    }

    /** Une commande vient d'être livrée : si c'est la 1re du filleul, le parrain reçoit son bon. */
    public function orderDelivered(Order $order): void
    {
        if (! $this->enabled()) {
            return;
        }

        $reward = ReferralReward::where('referee_id', $order->client_id)->where('status', 'pending')->first();
        if (! $reward) {
            return;
        }

        $rules = $this->rules();
        $min   = (float) ($rules['min_order'][$order->currency->value] ?? 0);

        if ((float) $order->subtotal < $min) {
            return;   // trop petite : on attend une vraie commande
        }

        $referrer = User::find($reward->referrer_id);

        // Même adresse de livraison que le parrain : probablement la même personne
        $sameAddress = $referrer && $order->delivery_latitude !== null && $referrer->addresses()
            ->whereNotNull('latitude')->get()
            ->contains(fn ($a) => app(DistanceCalculator::class)->km((float) $a->latitude, (float) $a->longitude, (float) $order->delivery_latitude, (float) $order->delivery_longitude) < 0.08);

        $thisMonth = ReferralReward::where('referrer_id', $reward->referrer_id)->where('status', 'granted')
            ->where('granted_at', '>=', now()->startOfMonth())->count();

        $refusal = match (true) {
            ! $referrer || ! $referrer->is_active          => 'referrer_inactive',
            $sameAddress                                    => 'same_address',
            $thisMonth >= (int) $rules['max_per_month']     => 'monthly_cap',
            default                                         => null,
        };

        if ($refusal) {
            $reward->update(['status' => 'refused', 'refusal_reason' => $refusal, 'order_id' => $order->id]);

            return;
        }

        DB::transaction(function () use ($reward, $referrer, $order, $rules) {
            $code = $this->personalCode($referrer, $referrer, 'MERCI', $rules['referrer_reward'], false);
            $reward->update(['status' => 'granted', 'order_id' => $order->id, 'reward_code_id' => $code?->id, 'granted_at' => now()]);
        });

        $referee = User::find($order->client_id);
        $this->notifier->notify($referrer, 'referral.reward', 'Merci pour le parrainage 🎉',
            \Illuminate\Support\Str::before((string) $referee?->name, ' ') . " a reçu sa première commande : un bon de {$this->amount($rules['referrer_reward'])} vous attend pour votre prochaine commande.",
            []);
    }

    /** Ce que la page « Parrainage » affiche. */
    public function summary(User $user): array
    {
        $rules = $this->rules();
        $rewards = ReferralReward::with('referee:id,name')->where('referrer_id', $user->id)->latest('id')->limit(50)->get();

        return [
            'enabled'  => $this->enabled(),
            'code'     => $this->enabled() ? $this->codeFor($user) : null,
            'rules'    => [
                'refereeDiscount' => $rules['referee_discount'],
                'referrerReward'  => $rules['referrer_reward'],
                'minOrder'        => $rules['min_order'],
                'validDays'       => (int) $rules['valid_days'],
            ],
            'stats' => [
                'invited' => $rewards->count(),
                'granted' => $rewards->where('status', 'granted')->count(),
                'pending' => $rewards->where('status', 'pending')->count(),
            ],
            'friends'  => $rewards->map(fn (ReferralReward $r) => [
                'name'   => Str::before((string) $r->referee?->name, ' '),
                'status' => $r->status,
                'date'   => $r->created_at->toIso8601String(),
            ])->values(),
            'vouchers' => $this->vouchers($user),
        ];
    }

    /** Bons personnels encore utilisables. */
    public function vouchers(User $user): array
    {
        return PromoCode::where('user_id', $user->id)->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))
            ->whereDoesntHave('orders', fn ($q) => $q->where('status', '!=', OrderStatus::Annulee->value))
            ->get()
            ->map(fn (PromoCode $p) => [
                'code'      => $p->code,
                'amounts'   => $p->amounts,
                'minAmounts' => $p->min_amounts,
                'firstOrderOnly' => $p->first_order_only,
                'endsAt'    => $p->ends_at?->toIso8601String(),
            ])->values()->all();
    }

    private function personalCode(User $owner, User $creator, string $prefix, array $amounts, bool $firstOrder): ?PromoCode
    {
        $rules = $this->rules();
        if ((float) ($amounts['USD'] ?? 0) <= 0 && (float) ($amounts['CDF'] ?? 0) <= 0) {
            return null;
        }

        do {
            $code = $prefix . '-' . Str::upper(Str::random(5));
        } while (PromoCode::where('code', $code)->exists());

        return PromoCode::create([
            'code'                => $code,
            'vendor_id'           => null,                       // financé par AStore
            'user_id'             => $owner->id,
            'type'                => 'fixed',
            'value'               => (float) ($amounts['USD'] ?? 0),
            'amounts'             => ['USD' => (float) ($amounts['USD'] ?? 0), 'CDF' => (float) ($amounts['CDF'] ?? 0)],
            'currency'            => 'USD',
            'min_subtotal'        => (float) ($rules['min_order']['USD'] ?? 0),
            'min_amounts'         => ['USD' => (float) ($rules['min_order']['USD'] ?? 0), 'CDF' => (float) ($rules['min_order']['CDF'] ?? 0)],
            'ends_at'             => now()->addDays((int) $rules['valid_days']),
            'max_uses'            => 1,
            'max_uses_per_client' => 1,
            'first_order_only'    => $firstOrder,
            'is_active'           => true,
            'created_by'          => $creator->id,
        ]);
    }

    private function amount(array $byCurrency): string
    {
        $usd = (float) ($byCurrency['USD'] ?? 0);
        $cdf = (float) ($byCurrency['CDF'] ?? 0);

        return trim(($usd > 0 ? rtrim(rtrim(number_format($usd, 2, ',', ' '), '0'), ',') . ' $' : '')
            . ($usd > 0 && $cdf > 0 ? ' / ' : '')
            . ($cdf > 0 ? number_format($cdf, 0, ',', ' ') . ' FC' : ''));
    }
}
