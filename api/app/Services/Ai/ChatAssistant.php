<?php

namespace App\Services\Ai;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;
use App\Services\PlatformSettings;
use App\Services\StatsService;
use App\Support\Cities;
use Illuminate\Support\Facades\Cache;

/**
 * Assistant IA en conversation, ouvert à tous : il répond selon la personne qui pose la question.
 *  - visiteur (non connecté) : informations publiques sur AStore uniquement ;
 *  - client  : + ses propres commandes ;
 *  - vendeur : + les statistiques de SA boutique ;
 *  - livreur : + ses propres courses et gains ;
 *  - admin   : + les agrégats globaux de la plateforme.
 *
 * Données personnelles : rien (téléphone, e-mail, adresse, mot de passe) n'est envoyé au fournisseur d'IA,
 * et ce qui ressemble à un numéro ou à une adresse e-mail est retiré du texte par précaution.
 * L'assistant n'agit jamais à la place de la personne : il explique comment faire.
 *
 * Limites : par personne connectée, par adresse IP pour les visiteurs, et un plafond commun
 * à tous les visiteurs pour qu'un robot ne puisse pas épuiser le quota des clients connectés.
 */
class ChatAssistant
{
    public const MAX_QUESTION = 500;

    public const MAX_HISTORY = 6;

    private const MAX_CONTEXT_CHARS = 6000;

    public function __construct(
        private AiClient $ai,
        private PlatformSettings $settings,
        private StatsService $stats,
    ) {}

    /** Questions par jour : pour une personne connectée, ou pour un visiteur (par adresse IP). */
    public function limitPerDay(bool $guest = false): int
    {
        $ai = $this->settings->all()['ai'] ?? [];

        return $guest ? (int) ($ai['chat_per_guest_daily'] ?? 10) : (int) ($ai['chat_per_user_daily'] ?? 20);
    }

    /** Questions restantes aujourd'hui (null = sans limite). */
    public function remainingToday(?User $user, string $ip): ?int
    {
        $limit = $this->limitPerDay($user === null);

        return $limit <= 0 ? null : max(0, $limit - (int) Cache::get($this->key($user, $ip), 0));
    }

    /**
     * @param  list<array{role: string, content: string}>  $history  échanges précédents (non conservés côté serveur)
     * @return array{answer: string, remaining: int|null}
     */
    public function answer(?User $user, string $ip, string $question, array $history): array
    {
        $key = $this->key($user, $ip);
        $limit = $this->limitPerDay($user === null);
        if ($limit > 0 && (int) Cache::get($key, 0) >= $limit) {
            throw new ChatLimitReached($user
                ? "Vous avez atteint la limite de {$limit} questions par jour. Revenez demain."
                : "Vous avez atteint la limite de {$limit} questions par jour. Créez un compte gratuit pour en poser davantage, ou revenez demain.");
        }

        $guestsKey = 'ai_chat_guests_'.now()->format('Y-m-d');
        $guestsTotal = (int) ($this->settings->all()['ai']['chat_guest_daily_total'] ?? 200);
        if ($user === null && $guestsTotal > 0 && (int) Cache::get($guestsKey, 0) >= $guestsTotal) {
            throw new ChatLimitReached("L'assistant a reçu beaucoup de questions aujourd'hui. Revenez demain, ou connectez-vous pour continuer.");
        }

        $role = $this->roleOf($user);
        $context = $this->scrub(mb_substr($this->context($user, $role), 0, self::MAX_CONTEXT_CHARS));

        $answer = $this->ai->chat(
            $this->system($role)."\n\nDonnées disponibles (JSON) :\n".$context,
            $this->messages($history, $this->scrub(mb_substr(trim($question), 0, self::MAX_QUESTION))),
        );

        foreach ($user === null ? [$key, $guestsKey] : [$key] as $counter) {
            Cache::add($counter, 0, now()->endOfDay());
            Cache::increment($counter);
        }

        return [
            'answer' => $this->scrub($answer),
            'remaining' => $this->remainingToday($user, $ip),
        ];
    }

    /** Retire ce qui ressemble à un numéro de téléphone ou à une adresse e-mail. */
    public function scrub(string $text): string
    {
        $text = preg_replace('/[\w.+-]+@[\w-]+(\.[\w-]+)+/u', '[e-mail]', $text) ?? $text;

        return preg_replace('/(\+|00)?\d[\d\s.\-]{7,}\d/', '[numéro]', $text) ?? $text;
    }

    private function key(?User $user, string $ip): string
    {
        $day = now()->format('Y-m-d');

        return $user ? "ai_chat_{$user->id}_{$day}" : 'ai_chat_guest_'.sha1($ip)."_{$day}";
    }

    private function roleOf(?User $user): string
    {
        return match (true) {
            $user === null => 'visiteur',
            $user->isAdmin() => 'admin',
            $user->role === UserRole::Vendeur => 'vendeur',
            $user->role === UserRole::Livreur => 'livreur',
            default => 'client',
        };
    }

    private function context(?User $user, string $role): string
    {
        $data = ['astore' => $this->publicFacts()] + match ($role) {
            'client' => ['mes_dernieres_commandes' => $this->clientOrders($user)],
            'vendeur' => ['ma_boutique_30_derniers_jours' => $this->stats->vendor($user, now()->subDays(30), now())],
            'livreur' => ['mes_courses_30_derniers_jours' => $this->stats->driver($user, now()->subDays(30), now())],
            'admin' => ['plateforme_30_derniers_jours' => $this->stats->admin(now()->subDays(30), now())],
            default => [],
        };

        return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR) ?: '{}';
    }

    /** Ce que n'importe quel visiteur peut savoir sur l'entreprise (repris des réglages publics). */
    private function publicFacts(): array
    {
        $s = $this->settings->all();
        $company = $s['company'] ?? [];

        return [
            'nom' => $company['name'] ?? 'AStore',
            'slogan' => $company['tagline'] ?? null,
            'presentation' => $company['about'] ?? null,
            'adresse_du_bureau' => $company['address'] ?? null,
            'horaires_du_support' => $company['hours'] ?? null,
            'delai_de_validation_vendeur_ou_livreur' => $company['validation_delay'] ?? null,
            'villes_desservies' => Cities::enabled($s),
            'frais_de_service_client_pourcent' => $s['fees']['client_percent'] ?? null,
            'commission_vendeur_pourcent' => $s['fees']['vendor_percent'] ?? null,
            'livraison' => [
                'forfait' => $s['delivery']['base_fee'] ?? null,
                'par_km' => $s['delivery']['per_km_fee'] ?? null,
                'distance_max_km' => $s['delivery']['max_distance_km'] ?? null,
            ],
            'paiement' => "Mobile money (l'argent est bloqué par AStore jusqu'à la livraison) ou espèces à la livraison, selon la boutique.",
            'contact' => 'Page Contact du site, ou WhatsApp du support',
            'inscription' => 'Créer un compte est gratuit : client, vendeur (boutique validée par l\'équipe) ou livreur (dossier vérifié).',
        ];
    }

    /** Seulement les commandes de cette personne, sans adresse ni coordonnées. */
    private function clientOrders(User $user): array
    {
        return Order::query()->where('client_id', $user->id)->latest('id')->limit(5)
            ->with('items:id,order_id,product_name,quantity')
            ->get(['id', 'status', 'total', 'currency', 'created_at'])
            ->map(fn (Order $order) => [
                'numero' => $order->id,
                'statut' => $order->status?->value,
                'total' => (string) $order->total,
                'devise' => $order->currency?->value,
                'date' => $order->created_at?->format('d/m/Y'),
                'articles' => $order->items->map(fn ($item) => "{$item->quantity} × {$item->product_name}")->values()->all(),
            ])->values()->all();
    }

    /** @return list<array{role: string, content: string}> */
    private function messages(array $history, string $question): array
    {
        $turns = collect($history)
            ->filter(fn ($m) => is_array($m) && in_array($m['role'] ?? null, ['user', 'assistant'], true) && is_string($m['content'] ?? null))
            ->map(fn (array $m) => ['role' => $m['role'], 'content' => $this->scrub(mb_substr(trim($m['content']), 0, 1000))])
            ->filter(fn (array $m) => $m['content'] !== '')
            ->values()
            ->all();

        $turns = array_slice($turns, -self::MAX_HISTORY);

        // La conversation doit commencer par la personne (exigence du fournisseur)
        while ($turns && $turns[0]['role'] !== 'user') {
            array_shift($turns);
        }

        $turns[] = ['role' => 'user', 'content' => $question];

        return $turns;
    }

    private function system(string $role): string
    {
        $base = <<<'TXT'
Tu es l'assistant d'AStore, une place de marché de Kinshasa (RDC) : les clients commandent auprès de boutiques,
et des livreurs indépendants les livrent à domicile.
Réponds dans la langue de la question (français par défaut), simplement, en quelques phrases (davantage si on demande un détail).
Sois chaleureux et précis.
Règles :
- Appuie-toi uniquement sur les données fournies. Si l'information n'y est pas, dis-le et oriente vers la page Contact.
- N'invente jamais de chiffre, de délai, de prix ni de garantie.
- Tu ne peux rien faire à la place de la personne (commander, annuler, rembourser, modifier un prix) : explique comment le faire dans l'application.
- Ne mentionne jamais de numéro de téléphone, d'adresse e-mail, de mot de passe ni de données sur d'autres personnes.
- Ne parle que d'AStore et de son activité ; pour un autre sujet, ramène poliment la conversation à AStore.
TXT;

        $roleText = match ($role) {
            'visiteur' => "Tu réponds à un visiteur non connecté : fonctionnement d'AStore, comment commander, la livraison, le paiement, devenir vendeur ou livreur. Tu n'as accès à aucun compte : pour une commande précise, invite-le à se connecter.",
            'client' => "Tu aides le client connecté : suivi de ses commandes, livraison, paiement (mobile money ou espèces à la livraison), code de livraison, délais. Tu ne connais que ses propres commandes.",
            'vendeur' => "Tu conseilles le vendeur connecté sur sa boutique : ventes, produits à stock faible, commandes à traiter, prix, promotions, réactivité. Donne 2 à 4 conseils concrets, chiffrés quand les données le permettent. Tu ne vois que sa boutique.",
            'livreur' => "Tu aides le livreur connecté : ses courses, ses gains, ses retraits, l'argent des paiements en espèces à remettre, les règles de livraison. Tu ne vois que ses propres chiffres.",
            default => "Tu aides l'équipe d'administration à lire l'activité de la plateforme : ventes, commandes, litiges, vendeurs, livreurs. Donne les chiffres fournis et signale les points d'attention. Tu ne décides rien à la place de l'équipe.",
        };

        return $base."\n".$roleText;
    }
}
