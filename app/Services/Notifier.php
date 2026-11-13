<?php

namespace App\Services;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\PayoutStatus;
use App\Enums\PayoutType;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Product;
use App\Models\User;
use App\Models\UserNotification;


class Notifier
{
    private const LOW_STOCK = 5;

    public function __construct(
        private WhatsAppService $whatsapp,
        private LedgerService $ledger,
        private PlatformSettings $settings,
        private PushService $push,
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
            'type'    => $type,
            'title'   => $title,
            'body'    => $body,
            'data'    => $data,
        ]);

        $this->push->send($user, $notification);

        if ($template !== null) {
            $this->whatsapp->queue($user, $template, $variables);
        }

        return $notification;
    }

    /** WhatsApp n°1 : nouvelle commande, au vendeur. */
    public function newOrder(Order $order): void
    {
        $vendor = $order->vendor;
        $amount = $this->money($order->subtotal, $order->currency);

        $this->notify(
            $vendor, 'order.new', 'Nouvelle commande',
            "Commande {$order->order_number} d'un montant de {$amount}. Ouvrez l'application pour l'accepter.",
            ['orderId' => $order->id],
            'new_order', [$vendor->name, $order->order_number, $amount],
        );
    }

    /** WhatsApp n°2 : le livreur a récupéré le colis, avec le code de livraison, au client. */
    public function driverOnTheWay(Order $order, User $driver): void
    {
        $client      = $order->client;
        $includeCode = (bool) config('whatsapp.client_code_in_message');

        $this->notify(
            $client, 'delivery.on_the_way', 'Votre livreur est en route',
            "{$driver->name} est en route avec la commande {$order->order_number}. Votre code de livraison est dans la commande : ne le donnez qu'après réception.",
            ['orderId' => $order->id],
            $includeCode ? 'driver_on_the_way' : 'driver_on_the_way_nocode',
            $includeCode
                ? [$client->name, $driver->name, $order->order_number, $order->delivery_code]
                : [$client->name, $driver->name, $order->order_number],
        );
    }

    /** WhatsApp n°3 : le livreur approche de son plafond d'espèces (une fois toutes les 12 h au plus). */
    public function checkDriverCash(int $driverId, Currency $currency): void
    {
        $driver  = User::with('driverProfile')->find($driverId);
        $profile = $driver?->driverProfile;

        if (! $profile) {
            return;
        }

        $rules = $this->settings->all()['cash'];
        $cap   = (int) round(((float) $rules['driver_max_holding'][$currency->value]) * 100);
        $owed  = $this->ledger->balance(LedgerAccount::DriverCash, $driverId, $currency);

        if ($cap <= 0 || $owed < $cap * ((float) $rules['warn_at_percent'] / 100)) {
            return;
        }

        if ($profile->cash_warning_sent_at && $profile->cash_warning_sent_at->gt(now()->subHours(12))) {
            return;
        }

        $profile->forceFill(['cash_warning_sent_at' => now()])->save();

        $owedText = $this->money($owed / 100, $currency);
        $capText  = $this->money($cap / 100, $currency);

        $this->notify(
            $driver, 'cash.limit', "Plafond d'espèces presque atteint",
            "Vous détenez {$owedText} d'espèces non reversées, pour un plafond de {$capText}. Reversez-les pour continuer à recevoir des courses en espèces.",
            [],
            'cash_limit', [$driver->name, $owedText, $capText],
        );
    }

    /** WhatsApp n°4 : le livreur est arrivé, au client. */
    public function driverArrived(Order $order): void
    {
        $client = $order->client;
        $driver = $order->driver;

        $this->notify(
            $client, 'delivery.arrived', 'Votre livreur est arrivé',
            "{$driver->name} est arrivé avec votre commande {$order->order_number}. Sortez récupérer votre colis.",
            ['orderId' => $order->id],
            'driver_arrived', [$client->name, $driver->name, $order->order_number],
        );
    }

    /** WhatsApp n°5 : anomalie sur un paiement, à tous les administrateurs actifs. */
    public function paymentToReview(Payment $payment): void
    {
        $amount = $this->money($payment->amount, $payment->currency);
        $reason = $payment->failure_reason === 'amount_mismatch'
            ? 'montant différent de celui attendu'
            : 'paiement reçu après la fin du délai';

        foreach (User::where('role', UserRole::Admin->value)->where('is_active', true)->get() as $admin) {
            $this->notify(
                $admin, 'payment.review', 'Anomalie de paiement',
                "Un paiement de {$amount} est à examiner : {$reason}.",
                ['paymentId' => $payment->id],
                'payment_review', [$admin->name, $amount, $reason],
            );
        }
    }

    /** Notifications dans l'application seulement (gratuites) : suivi de la commande. */
    public function orderStatus(Order $order, OrderStatus $to, ?User $actor): void
    {
        $number = $order->order_number;
        $client = $order->client;

        $forClient = match ($to) {
            OrderStatus::Acceptee      => ['Commande acceptée', "Le vendeur a accepté votre commande {$number}."],
            OrderStatus::EnPreparation => ['Commande en préparation', "Votre commande {$number} est en préparation."],
            OrderStatus::Prete         => ['Commande prête', "Votre commande {$number} est prête : un livreur va la récupérer."],
            OrderStatus::Livree        => ['Commande livrée', "Votre commande {$number} a été livrée. Merci !"],
            OrderStatus::Annulee       => ['Commande annulée', "Votre commande {$number} a été annulée."],
            default                    => null,
        };

        if ($forClient && $client && $actor?->id !== $client->id) {
            $this->notify($client, 'order.' . $to->value, $forClient[0], $forClient[1], ['orderId' => $order->id]);
        }

        // Le vendeur est prévenu de la livraison et d'une annulation (sauf commande jamais payée, qu'il n'a pas vue)
        $vendorTarget = in_array($to, [OrderStatus::Livree, OrderStatus::Annulee], true)
            && $actor?->id !== $order->vendor_id
            && $order->payment_status !== OrderPaymentStatus::Unpaid;

        if ($vendorTarget) {
            $this->notify(
                $order->vendor, 'order.' . $to->value,
                $to === OrderStatus::Livree ? 'Commande livrée' : 'Commande annulée',
                $to === OrderStatus::Livree ? "La commande {$number} a été livrée." : "La commande {$number} a été annulée.",
                ['orderId' => $order->id],
            );
        }
    }

    public function driverAssigned(Order $order, User $driver): void
    {
        $this->notify(
            $order->client, 'delivery.assigned', 'Un livreur a accepté votre commande',
            "{$driver->name} va récupérer votre commande {$order->order_number}.",
            ['orderId' => $order->id],
        );

        $this->notify(
            $order->vendor, 'delivery.assigned', 'Un livreur arrive',
            "{$driver->name} va récupérer la commande {$order->order_number}. Donnez-lui le code de remise.",
            ['orderId' => $order->id],
        );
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
            $this->notify($payout->user, 'payout.' . $payout->status->value, $title, $body, ['payoutId' => $payout->id]);
        }

        if ($refund && $payout->status === PayoutStatus::Failed) {
            foreach (User::where('role', UserRole::Admin->value)->where('is_active', true)->get() as $admin) {
                $this->notify(
                    $admin, 'refund.failed', 'Remboursement échoué',
                    "Le remboursement de {$amount} a échoué : relancez-le depuis l'espace finances.",
                    ['payoutId' => $payout->id],
                );
            }
        }
    }

    public function lowStock(Product $product): void
    {
        $this->notify(
            $product->vendor, 'stock.low', 'Stock faible',
            "Il ne reste que {$product->stock} « {$product->name} ».",
            ['productId' => $product->id],
        );
    }

    private function money(string|float $amount, Currency $currency): string
    {
        return $currency === Currency::Cdf
            ? number_format((float) $amount, 0, ',', ' ') . ' FC'
            : number_format((float) $amount, 2, ',', ' ') . ' USD';
    }

    public function ratingReceived(User $user, int $score): void
    {
        $this->notify($user, 'rating.received', 'Nouvelle note', "Vous avez reçu une note de {$score}/5.");
    }

    public function ratingAlert(User $user): void
    {
        foreach (User::where('role', UserRole::Admin->value)->where('is_active', true)->get() as $admin) {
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