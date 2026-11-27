<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Enums\UserRole;
use App\Events\NotificationCreated;
use App\Models\Claim;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Product;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\VendorStaff;
use App\Support\Cities;
use App\Support\Realtime;
use Illuminate\Support\Collection;

class Notifier
{
    private const LOW_STOCK = 5;

    public function __construct(
        private WhatsAppService $whatsapp,
        private LedgerService $ledger,
        private PlatformSettings $settings,
        private PushService $push,
        private DistanceCalculator $distance,
    ) {}

    /** Notification dans l'application (gratuite) et, si un modèle est donné, message WhatsApp (payant). */
    public function notify(
        User $user,
        string $type,
        string $title,
        string $body,
        array $data = [],
        ?string $template = null,
        array $variables = [],
    ): UserNotification {
        $notification = UserNotification::create([
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'data' => $data,
        ]);

        $this->push->send($user, $notification);
        Realtime::send(new NotificationCreated($notification));

        if ($template !== null) {
            $this->whatsapp->queue($user, $template, $variables);
        }

        $this->copyToStaff($user, $type, $title, $body, $data);

        return $notification;
    }

    /** Boutique avec employés : chacun reçoit aussi les alertes de son espace (commandes, catalogue, boutique). */
    private function copyToStaff(User $vendor, string $type, string $title, string $body, array $data): void
    {
        if ($vendor->role !== UserRole::Vendeur || ! VendorStaff::enabled()) {
            return;
        }

        $area = match (true) {
            str_starts_with($type, 'order.'), str_starts_with($type, 'delivery.') => 'orders',
            str_starts_with($type, 'stock.'), str_starts_with($type, 'product.') => 'catalog',
            str_starts_with($type, 'claim.'), str_starts_with($type, 'rating.') => 'shop',
            default => null,   // argent, retraits : propriétaire seulement
        };
        if ($area === null) {
            return;
        }

        $staff = VendorStaff::active()->with('user')->where('vendor_id', $vendor->id)->get()
            ->filter(fn ($s) => $s->can($area) && $s->user?->is_active);

        foreach ($staff as $member) {
            $copy = UserNotification::create([
                'user_id' => $member->user_id, 'type' => $type, 'title' => $title, 'body' => $body,
                'data' => $data + ['vendorId' => $vendor->id],
            ]);
            $this->push->send($member->user, $copy);
            Realtime::send(new NotificationCreated($copy));
        }
    }

    /** WhatsApp n°1 : nouvelle commande, au vendeur (et confirmation d'envoi au client pour les espèces). */
    public function newOrder(Order $order): void
    {
        $order->loadMissing(['vendor.vendorProfile', 'client', 'items']);
        $vendor = $order->vendor;
        $amount = $this->money($order->subtotal, $order->currency);
        $cash = $order->payment_status === OrderPaymentStatus::CashDue;

        $this->notify(
            $vendor, 'order.new', "Nouvelle commande {$order->order_number}",
            "{$this->items($order)}. Montant : {$amount}. "
                .($cash ? ($order->fulfillment === FulfillmentService::PICKUP ? "Paiement en espèces au retrait : encaissez {$this->due($order)}. " : 'Paiement en espèces à la livraison. ') : 'Déjà payée par mobile money. ')
                .match ($order->fulfillment) {
                    FulfillmentService::PICKUP => $order->is_deposit
                        ? "Réservation avec acompte : le client vient voir l'article à la boutique et vous paie le reste ({$this->money((float) $order->balance_due, $order->currency)}). "
                        : 'Retrait en boutique : le client vient la chercher. ',
                    FulfillmentService::VENDOR => "Vous livrez vous-même : {$this->place($order)}. ",
                    default => "Livraison : {$this->place($order)}. ",
                }."Acceptez-la dans l'application.",
            $this->data($order),
            'new_order', [$vendor->name, $order->order_number, $amount],
        );

        if ($cash && $order->client) {
            $this->notify(
                $order->client, 'order.placed', "Commande {$order->order_number} envoyée",
                "Votre commande chez {$this->shop($order)} est envoyée : {$this->items($order)}. "
                    ."À payer en espèces ".($order->fulfillment === FulfillmentService::PICKUP ? 'au retrait à la boutique' : 'à la livraison')." : {$this->due($order)}. Nous vous prévenons dès que le vendeur l'accepte.",
                $this->data($order),
            );
        }

        $this->admins($order, 'order.new', "Nouvelle commande {$order->order_number}",
            "{$this->shop($order)} · {$this->due($order)} · ".($cash ? 'espèces' : 'mobile money')." · {$this->place($order)}.");
    }

    /** WhatsApp n°2 : le livreur a récupéré le colis, avec le code de livraison, au client. */
    public function driverOnTheWay(Order $order, User $driver): void
    {
        $order->loadMissing(['client', 'vendor.vendorProfile']);
        $driver->loadMissing('driverProfile');
        $client = $order->client;
        $includeCode = (bool) config('whatsapp.client_code_in_message');
        $eta = $this->eta($order);

        $this->notify(
            $client, 'delivery.on_the_way', 'Votre livreur est en route',
            "{$this->driverLine($driver)} a récupéré votre commande {$order->order_number} chez {$this->shop($order)} et vient vers vous"
                .($eta ? ", arrivée prévue vers {$eta}" : '').'. '
                .($order->payment_status === OrderPaymentStatus::CashDue ? "Préparez {$this->due($order)} en espèces. " : '')
                ."Votre code de livraison est dans la commande : ne le donnez qu'après réception.",
            $this->data($order),
            $includeCode ? 'driver_on_the_way' : 'driver_on_the_way_nocode',
            $includeCode
                ? [$client->name, $driver->name, $order->order_number, $order->delivery_code]
                : [$client->name, $driver->name, $order->order_number],
        );
    }

    /** WhatsApp n°3 : le livreur approche de son plafond d'espèces (une fois toutes les 12 h au plus). */
    public function checkDriverCash(int $driverId, Currency $currency): void
    {
        $driver = User::with('driverProfile')->find($driverId);
        $profile = $driver?->driverProfile;

        if (! $profile) {
            return;
        }

        $rules = $this->settings->all()['cash'];
        $cap = (int) round(((float) $rules['driver_max_holding'][$currency->value]) * 100);
        $owed = $this->ledger->balance(LedgerAccount::DriverCash, $driverId, $currency);

        if ($cap <= 0 || $owed < $cap * ((float) $rules['warn_at_percent'] / 100)) {
            return;
        }

        if ($profile->cash_warning_sent_at && $profile->cash_warning_sent_at->gt(now()->subHours(12))) {
            return;
        }

        $profile->forceFill(['cash_warning_sent_at' => now()])->save();

        $owedText = $this->money($owed / 100, $currency);
        $capText = $this->money($cap / 100, $currency);

        $this->notify(
            $driver, 'cash.limit', "Plafond d'espèces presque atteint",
            "Vous détenez {$owedText} d'espèces non reversées, pour un plafond de {$capText}. Reversez-les pour continuer à recevoir des courses en espèces.",
            [],
            'cash_limit', [$driver->name, $owedText, $capText],
        );
    }

    /** WhatsApp n°4 : le livreur est arrivé, au client (et le vendeur suit la remise). */
    public function driverArrived(Order $order): void
    {
        $order->loadMissing(['client', 'driver.driverProfile', 'vendor.vendorProfile']);
        $client = $order->client;
        $driver = $order->driver;

        $this->notify(
            $client, 'delivery.arrived', 'Votre livreur est arrivé',
            "{$this->driverLine($driver)} est devant chez vous avec la commande {$order->order_number}. "
                .($order->payment_status === OrderPaymentStatus::CashDue ? "Montant à payer : {$this->due($order)}. " : '')
                .'Vérifiez le colis, puis donnez votre code de livraison.',
            $this->data($order),
            'driver_arrived', [$client->name, $driver->name, $order->order_number],
        );

        $this->notify(
            $order->vendor, 'delivery.arrived', "Commande {$order->order_number} chez le client",
            "{$driver->name} est arrivé chez le client : la remise est en cours.",
            $this->data($order),
        );

        $this->admins($order, 'delivery.arrived', "{$order->order_number} : livreur arrivé", "{$driver->name} est chez le client.");
    }

    /** WhatsApp n°5 : anomalie sur un paiement, à tous les administrateurs actifs. */
    public function paymentToReview(Payment $payment): void
    {
        $amount = $this->money($payment->amount, $payment->currency);
        $reason = $payment->failure_reason === 'amount_mismatch'
            ? 'montant différent de celui attendu'
            : 'paiement reçu après la fin du délai';

        foreach (User::adminsWho('finance.manage') as $admin) {
            $this->notify(
                $admin, 'payment.review', 'Anomalie de paiement',
                "Un paiement de {$amount} est à examiner : {$reason}.",
                ['paymentId' => $payment->id],
                'payment_review', [$admin->name, $amount, $reason],
            );
        }
    }

    /**
     * Suivi de la commande : chaque étape prévient le client, le vendeur, le livreur et (selon les
     * paramètres) l'équipe AStore, avec les détails utiles. Celui qui fait l'action n'est pas prévenu
     * de sa propre action, sauf quand le message lui sert de feuille de route.
     */
    public function orderStatus(Order $order, OrderStatus $to, ?User $actor, ?string $note = null): void
    {
        $order->loadMissing(['client', 'vendor.vendorProfile', 'driver.driverProfile', 'items']);

        $number = $order->order_number;
        $client = $order->client;
        $vendor = $order->vendor;
        $driver = $order->driver;
        $shop = $this->shop($order);
        $data = $this->data($order, ['step' => $to->value]);
        $not = fn (?User $u) => $u && $actor?->id !== $u->id;

        switch ($to) {
            case OrderStatus::Acceptee:
                if ($not($client)) {
                    $this->notify($client, 'order.acceptee', "Commande {$number} acceptée",
                        "{$shop} a accepté votre commande ({$this->items($order)}) et va la préparer.", $data);
                }
                $this->admins($order, 'order.acceptee', "{$number} acceptée", "{$shop} a accepté la commande.");
                break;

            case OrderStatus::EnPreparation:
                if ($not($client)) {
                    $this->notify($client, 'order.en_preparation', "Commande {$number} en préparation",
                        "{$shop} prépare votre commande. ".match ($order->fulfillment) {
                            FulfillmentService::PICKUP => 'Vous serez prévenu dès qu’elle sera prête à retirer.',
                            FulfillmentService::VENDOR => 'La boutique vous la livrera elle-même.',
                            default => "Nous cherchons un livreur dès qu'elle est prête.",
                        }, $data);
                }
                $this->admins($order, 'order.en_preparation', "{$number} en préparation", "{$shop} prépare la commande.");
                break;

            case OrderStatus::Prete:
                // Retrait en boutique / livraison par la boutique : aucun livreur AStore à chercher
                if ($order->fulfillment !== FulfillmentService::DRIVER) {
                    if ($not($client)) {
                        $this->notify($client, 'order.prete', $order->fulfillment === FulfillmentService::PICKUP ? "Commande {$number} prête à retirer" : "Commande {$number} prête",
                            $order->fulfillment === FulfillmentService::PICKUP
                                ? "Votre commande vous attend chez {$shop} ({$this->place($order)}). Sur place, donnez le code affiché sur votre commande."
                                    .($order->is_deposit ? " Reste à payer à la boutique : {$this->money((float) $order->balance_due, $order->currency)}." : '')
                                : "{$shop} va partir vous livrer. Donnez le code affiché sur votre commande à la remise.", $data);
                    }
                    $this->admins($order, 'order.prete', "{$number} prête", $order->fulfillment === FulfillmentService::PICKUP ? "Prête à retirer chez {$shop}." : "{$shop} livre elle-même.");
                    break;
                }
                // Livraison groupée : le livreur part quand toutes les boutiques du panier sont prêtes
                $batch = $driver === null ? $order->readyForPickupGroup() : null;
                if ($not($client)) {
                    $this->notify($client, 'order.prete', "Commande {$number} prête",
                        "Votre commande est prête chez {$shop}. "
                            .($order->delivery_group && $driver === null && $batch === null
                                ? 'Livraison groupée : le livreur passe dès que vos autres boutiques sont prêtes.'
                                : 'Un livreur va venir la récupérer.'), $data);
                }
                if ($batch !== null) {
                    $this->nearbyDrivers($order);
                }
                $this->admins($order, 'order.prete', "{$number} prête", "En attente d'un livreur chez {$shop}.");
                break;

            case OrderStatus::EnLivraison:
                if ($order->fulfillment === FulfillmentService::VENDOR) {
                    if ($not($client)) {
                        $this->notify($client, 'order.en_livraison', "Commande {$number} en route",
                            "{$shop} est en route pour vous livrer. Donnez le code affiché sur votre commande seulement après avoir reçu le colis.", $data);
                    }
                    $this->admins($order, 'order.en_livraison', "{$number} en livraison", "{$shop} livre elle-même.");
                    break;
                }
                // Le client reçoit « Votre livreur est en route » (driverOnTheWay), avec l'heure d'arrivée
                if ($not($vendor) && $driver) {
                    $this->notify($vendor, 'order.en_livraison', "Commande {$number} remise au livreur",
                        "{$driver->name} a récupéré le colis et part chez le client ({$this->place($order)}).", $data);
                }
                if ($driver) {
                    $this->notify($driver, 'delivery.go_client', "Direction le client : {$number}",
                        "Livrez à {$client?->name}".($client?->phone ? " ({$client->phone})" : '').", {$this->place($order)}. "
                            .($order->payment_status === OrderPaymentStatus::CashDue
                                ? "À encaisser en espèces : {$this->due($order)}. "
                                : 'Déjà payée : rien à encaisser. ')
                            .'Demandez le code de livraison au client à la remise.',
                        $data);
                }
                $this->admins($order, 'order.en_livraison', "{$number} en livraison", ($driver?->name ?? 'Le livreur').' est en route vers le client.');
                break;

            case OrderStatus::Livree:
                if ($not($client)) {
                    $this->notify($client, 'order.livree', $order->fulfillment === FulfillmentService::PICKUP ? "Commande {$number} retirée" : "Commande {$number} livrée",
                        ($order->fulfillment === FulfillmentService::PICKUP ? "Vous avez retiré votre commande chez {$shop}." : "Votre commande de {$shop} a été livrée".($driver ? " par {$driver->name}" : '').'.')
                            .($driver ? ' Merci ! Donnez votre avis sur le vendeur et le livreur.' : ' Merci ! Donnez votre avis sur la boutique.'), $data);
                }
                if ($vendor) {
                    $this->notify($vendor, 'order.livree', "Commande {$number} livrée",
                        $order->fulfillment === FulfillmentService::PICKUP && $order->payment_status === OrderPaymentStatus::CashDue
                            ? "Remise à {$client?->name}. Vous avez encaissé {$this->due($order)} en espèces : la part d'AStore ({$this->money((float) $order->charge_amount - (float) $order->subtotal + (float) $order->commission_amount, $order->payment_currency ?? $order->currency)}) sera déduite de vos prochains gains."
                            : "Livrée à {$client?->name}. Votre part de la vente est créditée sur votre portefeuille.", $data);
                }
                if ($driver) {
                    $this->notify($driver, 'delivery.done', "Livraison {$number} terminée",
                        'Bravo ! Votre gain est ajouté à votre portefeuille.'
                            .($order->payment_status === OrderPaymentStatus::CashDue ? " Pensez à reverser les espèces encaissées ({$this->due($order)})." : ''), $data);
                }
                $this->admins($order, 'order.livree', "{$number} livrée", "{$shop} → {$client?->name}".($driver ? ", par {$driver->name}" : '').'.');
                break;

            case OrderStatus::Annulee:
                $by = $this->cancelledBy($order, $actor);
                $reason = $note ? " Motif : {$note}." : '';
                // Livraison ratée : client et livreur ont déjà été prévenus au moment du signalement
                $failed = $order->delivery()->whereNotNull('failed_at')->exists();

                if ($not($client) && ! $failed) {
                    $this->notify($client, 'order.annulee', "Commande {$number} annulée",
                        "Votre commande chez {$shop} a été annulée {$by}.{$reason} {$this->refundLine($order)}", $data);
                }
                // Le vendeur n'a jamais vu une commande non payée : inutile de le prévenir
                if ($not($vendor) && $order->visibleToVendor()) {
                    $this->notify($vendor, 'order.annulee', "Commande {$number} annulée",
                        "La commande de {$client?->name} a été annulée {$by}.{$reason} Le stock a été remis à jour.", $data);
                }
                if ($not($driver) && ! $failed) {
                    $this->notify($driver, 'order.annulee', "Course {$number} annulée",
                        "Cette commande a été annulée {$by} : ne vous déplacez plus."
                            .($order->delivery()->whereNotNull('started_at')->exists() ? ' Rapportez le colis à la boutique.' : ''), $data);
                }
                $this->admins($order, 'order.annulee', "{$number} annulée", "Annulée {$by}.{$reason}", true);
                break;

            default:
                break;
        }
    }

    public function driverAssigned(Order $order, User $driver): void
    {
        $order->loadMissing(['client', 'vendor.vendorProfile', 'items']);
        $driver->loadMissing('driverProfile');
        $data = $this->data($order, ['step' => 'driver_assigned']);

        $this->notify(
            $order->client, 'delivery.assigned', 'Un livreur a accepté votre commande',
            "{$this->driverLine($driver)} va récupérer votre commande {$order->order_number} chez {$this->shop($order)}. Suivez-le en direct sur la carte.",
            $data,
        );

        $this->notify(
            $order->vendor, 'delivery.assigned', "Un livreur arrive : {$order->order_number}",
            "{$this->driverLine($driver)} vient récupérer la commande ({$this->items($order)}). Ne remettez le colis qu'en lui donnant le code de remise.",
            $data,
        );

        $profile = $order->vendor?->vendorProfile;
        $this->notify(
            $driver, 'delivery.go_shop', "Course acceptée : {$order->order_number}",
            "Allez chez {$this->shop($order)}"
                .($profile ? ', '.trim(implode(', ', array_filter([$profile->street, $profile->district, $profile->city])), ', ') : '')
                .($order->vendor?->phone ? " ({$order->vendor->phone})" : '')
                .". À récupérer : {$this->items($order)}. Le vendeur vous donnera le code de remise.",
            $data,
        );

        $this->admins($order, 'delivery.assigned', "{$order->order_number} : livreur trouvé", "{$driver->name} va chez {$this->shop($order)}.");
    }

    /** Le livreur s'est désisté avant le ramassage : la commande repart chez les livreurs. */
    public function driverReleased(Order $order, User $driver, bool $byAdmin = false): void
    {
        $order->loadMissing(['client', 'vendor.vendorProfile', 'items']);
        $data = $this->data($order, ['step' => 'driver_released']);

        if ($byAdmin) {
            $this->notify($driver, 'delivery.removed', "Course {$order->order_number} retirée",
                "L'équipe AStore vous a retiré cette course : ne vous rendez plus chez {$this->shop($order)}.", $data);
        }

        $this->notify($order->client, 'delivery.released', "Nouveau livreur en recherche : {$order->order_number}",
            "{$driver->name} n'a pas pu prendre votre commande. Nous cherchons un autre livreur, sans frais pour vous.", $data);
        $this->notify($order->vendor, 'delivery.released', "Le livreur s'est désisté : {$order->order_number}",
            "{$driver->name} ne viendra pas. La commande est de nouveau proposée aux livreurs : ne remettez le colis à personne d'autre sans le code.", $data);
        if (! $byAdmin) {
            $this->admins($order, 'delivery.released', "{$order->order_number} : livreur désisté", "{$driver->name} s'est désisté.", true);
        }

        $this->nearbyDrivers($order);
    }

    /** Réclamation : la version du vendeur est arrivée. */
    public function claimVendorResponded(Claim $claim): void
    {
        $claim->loadMissing(['order', 'client']);
        $number = $claim->order?->order_number;
        $data = ['claimId' => $claim->id, 'orderId' => $claim->order_id, 'orderNumber' => $number];

        $this->notify($claim->client, 'claim.vendor_responded', "Réclamation {$number} : le vendeur a répondu",
            "Le vendeur a donné sa version. L'équipe AStore examine votre réclamation et vous répond rapidement.", $data);

        foreach (User::adminsWho('claims.manage') as $admin) {
            $this->notify($admin, 'claim.vendor_responded', "Réclamation {$number} : réponse du vendeur", 'Le dossier est complet : vous pouvez trancher.', $data);
        }
    }

    /** Réclamation tranchée : le vendeur est prévenu aussi. */
    public function claimClosedForVendor(Claim $claim, bool $accepted, string $response): void
    {
        $claim->loadMissing(['order', 'vendor']);
        $number = $claim->order?->order_number;

        $this->notify($claim->vendor, 'claim.closed', $accepted ? "Réclamation {$number} acceptée" : "Réclamation {$number} rejetée",
            ($accepted ? 'La réclamation du client a été jugée fondée. ' : 'La réclamation du client a été rejetée. ')."Décision : {$response}",
            ['claimId' => $claim->id, 'orderId' => $claim->order_id, 'orderNumber' => $number]);
    }

    // ─── Aides pour des messages détaillés ────────────────────

    /** Livraison groupée débloquée après l'attente maximale : les livreurs sont prévenus. */
    public function groupReleased(Order $order): void
    {
        $this->nearbyDrivers($order);
    }

    /** Course groupée acceptée : un message au client, un par boutique, et la feuille de route du livreur. */
    public function groupAssigned(Collection $orders, User $driver): void
    {
        $orders = $orders->each(fn (Order $o) => $o->loadMissing(['client', 'vendor.vendorProfile', 'items']));
        $driver->loadMissing('driverProfile');
        $first = $orders->first();
        $shops = $orders->map(fn (Order $o) => $this->shop($o))->unique()->implode(', ');
        $numbers = $orders->pluck('order_number')->implode(', ');
        $data = $this->data($first, ['step' => 'driver_assigned']);

        $this->notify(
            $first->client, 'delivery.assigned', 'Un livreur a accepté votre commande',
            "{$this->driverLine($driver)} va récupérer vos {$orders->count()} commandes ({$numbers}) chez {$shops}, puis vous les livrer ensemble. "
                .'Un seul code de livraison pour tout. Suivez-le en direct sur la carte.',
            $data,
        );

        foreach ($orders as $order) {
            $this->notify(
                $order->vendor, 'delivery.assigned', "Un livreur arrive : {$order->order_number}",
                "{$this->driverLine($driver)} vient récupérer la commande ({$this->items($order)}). Ne remettez le colis qu'en lui donnant le code de remise.",
                $this->data($order, ['step' => 'driver_assigned']),
            );
        }

        $stops = $orders->values()->map(function (Order $o, int $i) {
            $p = $o->vendor?->vendorProfile;

            return ($i + 1).') '.$this->shop($o)
                .($p ? ', '.trim(implode(', ', array_filter([$p->street, $p->district])), ', ') : '')
                ." : {$this->items($o, 2)}";
        })->implode(' ; ');

        $this->notify(
            $driver, 'delivery.go_shop', "Course groupée acceptée : {$orders->count()} boutiques",
            "Récupérez les colis : {$stops}. Chaque boutique vous donne son code de remise, puis livrez tout à {$first->client?->name}, {$this->place($first)}.",
            $data,
        );

        $this->admins($first, 'delivery.assigned', "{$numbers} : livreur trouvé (course groupée)", "{$driver->name} va chez {$shops}.");
    }

    /** @var array<string, true> groupes déjà annoncés aux livreurs pendant cette requête */
    private array $announcedGroups = [];

    private ?int $announcedFor = null;

    /** Prévient les livreurs disponibles autour de la boutique (sans attendre qu'ils ouvrent la page). */
    private function nearbyDrivers(Order $order): void
    {
        $rules = $this->settings->all();

        if (! ($rules['notifications']['drivers_new_order'] ?? true) || $order->pickup_latitude === null
            || ($order->fulfillment ?? 'driver') !== FulfillmentService::DRIVER) {
            return;
        }
        $fulfillment = app(FulfillmentService::class);

        // Livraison groupée : une seule annonce pour tout le groupe
        $batch = $order->readyForPickupGroup();
        if ($batch === null) {
            return;
        }
        if ($order->delivery_group) {
            $request = app()->bound('request') ? spl_object_id(app('request')) : 0;
            if ($this->announcedFor !== $request) {
                $this->announcedGroups = [];
                $this->announcedFor = $request;
            }
            if (isset($this->announcedGroups[$order->delivery_group])) {
                return;
            }
            $this->announcedGroups[$order->delivery_group] = true;
        }
        $grouped = $batch->count() > 1;
        if ($grouped) {
            $batch->each(fn (Order $o) => $o->loadMissing('vendor.vendorProfile'));
        }

        $radius = (float) $rules['delivery']['driver_radius_km'];
        $factor = (float) ($rules['delivery']['road_factor'] ?? 1.3);

        DriverProfile::with('user')
            ->where('is_validated', true)
            ->where('is_available', true)
            ->whereNotNull('current_latitude')
            ->get()
            ->map(fn ($p) => [$p, round($this->distance->km($p->current_latitude, $p->current_longitude, $order->pickup_latitude, $order->pickup_longitude) * $factor, 1)])
            ->filter(fn ($row) => $row[1] <= $radius && $row[0]->user?->is_active)
            // Colis volumineux : seulement les livreurs avec un véhicule adapté
            ->filter(fn ($row) => $fulfillment->canCarry($row[0], (string) $order->size_class))
            // Ses communes et ses horaires de travail : pas d'alerte en dehors
            ->filter(fn ($row) => ! ($rules['features']['work_zones'] ?? true)
                || ($row[0]->worksFor($order->pickup_commune, $order->delivery_commune) && $row[0]->onShift()))
            // Plusieurs villes ouvertes : seulement les livreurs de la ville de la boutique
            ->filter(fn ($row) => ! Cities::multi($rules) || Cities::of($order->pickup_city) === $row[0]->workCity())
            ->sortBy(fn ($row) => $row[1])
            // Niveaux des livreurs : les meilleurs sont prévenus d'abord (les autres voient la course un peu plus tard)
            ->pipe(function ($rows) {
                $levels = app(DriverLevelService::class);
                $first = $rows->filter(fn ($row) => $levels->prioritySeconds((int) $row[0]->user_id) === 0);

                return $first->isNotEmpty() ? $first : $rows;
            })
            ->take(30)
            ->each(fn ($row) => $this->notify(
                $row[0]->user, 'order.available',
                $grouped ? "Course groupée à {$row[1]} km : {$batch->count()} boutiques" : "Nouvelle course à {$row[1]} km",
                ($grouped ? $batch->map(fn (Order $o) => $this->shop($o))->unique()->implode(' + ') : $this->shop($order))
                    ." · livraison vers {$order->delivery_district}".($order->delivery_district ? ', ' : '')."{$order->delivery_city}"
                    .' · frais de livraison '.$batch->groupBy(fn (Order $o) => $o->currency->value)
                        ->map(fn ($orders) => $this->money((float) $orders->sum('delivery_fee'), $orders->first()->currency))->implode(' + ')
                    .($batch->contains(fn (Order $o) => $o->payment_status === OrderPaymentStatus::CashDue) ? ' · espèces à encaisser' : ' · déjà payée').'. Le premier qui accepte la prend.',
                $this->data($order, ['step' => 'available']),
            ));
    }

    /** L'équipe AStore : tout si l'option est active, sinon seulement ce qui demande une action. */
    private function admins(Order $order, string $type, string $title, string $body, bool $important = false): void
    {
        if (! $important && ! ($this->settings->all()['notifications']['admin_every_step'] ?? false)) {
            return;
        }

        foreach ($this->adminUsers() as $admin) {
            $this->notify($admin, $type, $title, $body, $this->data($order));
        }
    }

    private ?Collection $adminCache = null;

    private function adminUsers(): Collection
    {
        return $this->adminCache ??= User::adminsWho('orders.view');
    }

    private function data(Order $order, array $extra = []): array
    {
        return ['orderId' => $order->id, 'orderNumber' => $order->order_number] + $extra;
    }

    private function shop(Order $order): string
    {
        return $order->vendor?->vendorProfile?->business_name ?: ($order->vendor?->name ?? 'la boutique');
    }

    /** « 2× Riz 25 kg (Sac), 1× Huile et 3 autres articles » */
    private function items(Order $order, int $max = 3): string
    {
        $items = $order->items;
        $line = $items->take($max)
            ->map(fn ($i) => "{$i->quantity}× {$i->product_name}".($i->variant_label ? " ({$i->variant_label})" : ''))
            ->implode(', ');
        $more = $items->count() - $max;

        return $line.($more > 0 ? " et {$more} autre".($more > 1 ? 's articles' : ' article') : '');
    }

    private function place(Order $order): string
    {
        return trim(implode(', ', array_filter([$order->delivery_street, $order->delivery_district, $order->delivery_city])), ', ');
    }

    /** Ce que le client paie réellement (dans sa devise de paiement). */
    private function due(Order $order): string
    {
        return $order->charge_amount !== null && $order->payment_currency
            ? $this->money($order->charge_amount, $order->payment_currency)
            : $this->money($order->total, $order->currency);
    }

    private function eta(Order $order): ?string
    {
        return $order->estimated_delivery_at?->timezone('Africa/Kinshasa')->format('H\hi');
    }

    /** « Patrick (moto, 0812345678) » */
    private function driverLine(User $driver): string
    {
        $vehicle = $driver->driverProfile?->vehicle_type?->value;
        $extra = array_filter([$vehicle, $driver->phone]);

        return $driver->name.($extra ? ' ('.implode(', ', $extra).')' : '');
    }

    private function cancelledBy(Order $order, ?User $actor): string
    {
        return match (true) {
            $actor === null => $order->payment_status === OrderPaymentStatus::Unpaid ? 'faute de paiement dans le délai' : 'automatiquement',
            $actor->id === $order->client_id => 'par le client',
            $actor->id === $order->vendor_id => 'par le vendeur',
            $actor->role === UserRole::Admin => "par l'équipe AStore",
            default => 'par le livreur',
        };
    }

    private function refundLine(Order $order): string
    {
        return match ($order->fresh()?->payment_status ?? $order->payment_status) {
            OrderPaymentStatus::Paid, OrderPaymentStatus::Refunded => "Vous êtes remboursé de {$this->due($order)} sur votre mobile money.",
            OrderPaymentStatus::CashDue => "Vous n'avez rien à payer.",
            default => "Aucun montant n'a été prélevé.",
        };
    }

    public function payoutFinished(Payout $payout): void
    {
        $amount = $this->money($payout->amount, $payout->currency);
        $refund = $payout->type === PayoutType::Refund;

        [$title, $body] = match ($payout->status) {
            PayoutStatus::Succeeded => $refund
                ? ['Remboursement envoyé', "Nous vous avons remboursé {$amount} sur votre mobile money."]
                : ['Retrait envoyé', "{$amount} ont été envoyés sur votre mobile money."],
            PayoutStatus::Failed => $refund
                ? ['Remboursement en cours', "Le remboursement de {$amount} a rencontré un problème : notre équipe s'en occupe."]
                : ['Retrait échoué', "Le retrait de {$amount} a échoué. Le montant est revenu dans votre portefeuille."],
            default => [null, null],
        };

        if ($title) {
            $this->notify($payout->user, 'payout.'.$payout->status->value, $title, $body, ['payoutId' => $payout->id]);
        }

        if ($refund && $payout->status === PayoutStatus::Failed) {
            foreach (User::adminsWho('finance.manage') as $admin) {
                $this->notify(
                    $admin, 'refund.failed', 'Remboursement échoué',
                    "Le remboursement de {$amount} a échoué : relancez-le depuis l'espace finances.",
                    ['payoutId' => $payout->id],
                );
            }
        }
    }

    public function lowStock(Product $product, ?int $left = null, ?string $variant = null): void
    {
        $left ??= $product->stock;
        $name = $product->name.($variant ? " ({$variant})" : '');

        $this->notify(
            $product->vendor,
            $left <= 0 ? 'stock.out' : 'stock.low',
            $left <= 0 ? 'Rupture de stock' : 'Stock bas',
            $left <= 0
                ? "« {$name} » est épuisé : il n'est plus proposé aux clients. Réapprovisionnez puis mettez à jour le stock."
                : "Il ne reste que {$left} « {$name} » (votre seuil d'alerte : {$product->lowStockThreshold()}). Pensez à réapprovisionner.",
            ['productId' => $product->id],
        );
    }

    private function money(string|float $amount, Currency $currency): string
    {
        return $currency === Currency::Cdf
            ? number_format((float) $amount, 0, ',', ' ').' FC'
            : number_format((float) $amount, 2, ',', ' ').' USD';
    }

    public function ratingReceived(User $user, int $score): void
    {
        $this->notify($user, 'rating.received', 'Nouvelle note', "Vous avez reçu une note de {$score}/5.");
    }

    public function ratingAlert(User $user): void
    {
        foreach (User::adminsWho('reviews.manage') as $admin) {
            $this->notify(
                $admin, 'rating.alert', 'Note basse',
                "{$user->name} ({$user->role->value}) a une moyenne de {$user->rating_average}/5 sur {$user->rating_count} notes.",
                ['userId' => $user->id],
            );
        }
    }

    public function productModerated(Product $product, bool $blocked, ?string $reason = null): void
    {
        $this->notify(
            $product->vendor, $blocked ? 'product.blocked' : 'product.unblocked',
            $blocked ? 'Produit bloqué' : 'Produit débloqué',
            $blocked
                ? "« {$product->name} » a été retiré du catalogue : {$reason}"
                : "« {$product->name} » est de nouveau visible dans le catalogue.",
            ['productId' => $product->id],
        );
    }

    /** Une seule alerte par commande quand le trajet passe au rouge. */
    public function trafficDelay(Order $order, int $minutes): void
    {
        if ($order->traffic_alert_sent_at !== null) {
            return;
        }

        $order->forceFill(['traffic_alert_sent_at' => now()])->save();

        $this->notify(
            $order->client, 'delivery.traffic', 'Embouteillages sur le trajet',
            "Votre commande {$order->order_number} prend du retard à cause de la circulation : arrivée estimée dans environ {$minutes} min.",
            ['orderId' => $order->id],
        );
    }
}
