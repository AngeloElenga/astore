<?php

namespace App\Services;

use App\Models\DeviceToken;
use App\Models\User;
use App\Models\UserNotification;
use App\Push\PushGateway;
use App\Support\Translate;
use Illuminate\Support\Facades\DB;

class PushService
{
    public function __construct(private PushGateway $gateway) {}

    public function send(User $user, UserNotification $notification): void
    {
        if (config('services.fcm.driver') === 'off' || ! $user->push_enabled) {
            return;
        }

        $tokens = DeviceToken::where('user_id', $user->id)->pluck('token');

        if ($tokens->isEmpty()) {
            return;
        }

        $data = array_merge(
            array_filter((array) $notification->data, 'is_scalar'),
            ['type' => $notification->type, 'notificationId' => $notification->id, 'url' => $this->link($user, $notification)],
        );

        // Envoi une fois l'enregistrement validé, pour ne jamais annoncer une action annulée
        // Dans la langue de la personne (lingala, swahili ou français)
        $locale = $user->messageLocale();
        $title = Translate::text($notification->title, $locale);
        $body = Translate::text($notification->body, $locale);

        DB::afterCommit(function () use ($tokens, $title, $body, $data) {
            foreach ($tokens as $token) {
                try {
                    if ($this->gateway->send($token, $title, $body, $data) === 'invalid') {
                        DeviceToken::where('token', $token)->delete();
                    }
                } catch (\Throwable $e) {
                    report($e);   // un échec de push ne doit jamais bloquer une commande
                }
            }
        });
    }

    /** Page à ouvrir au toucher de la notification (mêmes règles que le site). */
    public function link(User $user, UserNotification $n): string
    {
        $data = (array) $n->data;
        $role = $user->role->value;
        $type = $n->type;
        $order = $data['orderId'] ?? null;

        return match (true) {
            str_starts_with($type, 'contact.') => '/admin/messages',
            $type === 'product.ai_flag' => '/admin/catalogue',
            str_starts_with($type, 'fx.') => '/admin/parametres',
            $type === 'system.backup_failed' => '/admin/systeme',
            str_starts_with($type, 'alert.') && $role === 'admin' => '/admin/alertes',
            $type === 'chat.reported' => '/admin/discussions?c='.($data['conversationId'] ?? ''),
            $type === 'chat.message' => match ($role) {
                'admin' => '/admin/discussions?c='.($data['conversationId'] ?? ''),
                'vendeur' => '/vendeur/messages?c='.($data['conversationId'] ?? ''),
                default => '/compte/messages?c='.($data['conversationId'] ?? ''),
            },
            $type === 'review.new' && $role === 'vendeur' => '/vendeur/avis',
            str_starts_with($type, 'offer.') => $role === 'vendeur' ? '/vendeur/offres' : '/compte/offres',
            str_starts_with($type, 'subscription.') => '/vendeur/abonnement',
            $type === 'kyb.submitted' => '/admin/verifications?vendor='.($data['userId'] ?? ''),
            $type === 'loyalty.earned' => '/compte/fidelite',
            str_starts_with($type, 'pass.') => '/compte/abonnement-livraison',
            $type === 'wishlist.gift' => '/compte/listes',
            $type === 'driver.level' => '/livreur',
            str_starts_with($type, 'kyb.') => '/vendeur/verification',
            str_starts_with($type, 'group.') && ! empty($data['groupBuyCode']) && empty($data['orderId']) => '/groupe/'.$data['groupBuyCode'],
            str_starts_with($type, 'claim.') && $role === 'admin' => '/admin/reclamations',
            str_starts_with($type, 'claim.') && $role === 'vendeur' => '/vendeur/reclamations',
            $role === 'livreur' && $type === 'order.available' => '/livreur/livraisons',
            $role === 'livreur' && ($type === 'delivery.done' || str_starts_with($type, 'cash.')) => '/livreur/revenus',
            $order !== null => match ($role) {
                'client' => "/suivi/{$order}",
                'vendeur' => "/vendeur/commandes/{$order}",
                'livreur' => '/livreur/en-cours',
                default => "/admin/commandes/{$order}",
            },
            isset($data['productId']) => $role === 'vendeur' ? '/vendeur/produits' : "/produits/{$data['productId']}",
            isset($data['payoutId']) => $role === 'client' ? '/compte/commandes' : "/{$role}",
            default => '/notifications',
        };
    }
}
