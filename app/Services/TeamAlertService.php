<?php

namespace App\Services;

use App\Models\Order;
use App\Models\TeamAlert;
use App\Models\User;
use App\Sms\SmsGateway;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Bouton « Alerter l'équipe » : tout le monde peut prévenir l'équipe AStore d'une urgence.
 * Un SOS (danger, accident, agression) part aussi par SMS au numéro d'astreinte, avec la position.
 */
class TeamAlertService
{
    public function __construct(private Notifier $notifier, private PlatformSettings $settings) {}

    public function raise(User $user, string $kind, ?string $message, ?int $orderId, ?float $lat, ?float $lng): TeamAlert
    {
        $order = $orderId ? Order::find($orderId) : null;
        abort_if($orderId && (! $order || ! in_array((int) $user->id, [(int) $order->client_id, (int) $order->vendor_id, (int) $order->driver_id], true)), 404, 'Commande introuvable.');

        // Une alerte encore ouverte sur la même commande : on la complète au lieu d'en créer une autre
        $alert = TeamAlert::where('user_id', $user->id)->where('status', '!=', 'resolved')
            ->where('created_at', '>=', now()->subMinutes(30))
            ->when($order, fn ($q) => $q->where('order_id', $order->id))->latest('id')->first();

        $data = [
            'kind' => $kind,
            'message' => $message ? Str::limit($message, 500, '') : null,
            'order_id' => $order?->id,
        ] + ($lat !== null && $lng !== null ? ['latitude' => $lat, 'longitude' => $lng, 'position_at' => now()] : []);

        if ($alert) {
            $alert->update(array_filter($data, fn ($v) => $v !== null));
        } else {
            $alert = TeamAlert::create($data + ['user_id' => $user->id, 'role' => $user->role->value, 'status' => 'open']);
        }

        $this->notifyTeam($alert->fresh(['user', 'order']));

        return $alert;
    }

    public function updatePosition(TeamAlert $alert, float $lat, float $lng): void
    {
        $alert->update(['latitude' => $lat, 'longitude' => $lng, 'position_at' => now()]);
    }

    public function acknowledge(TeamAlert $alert, User $admin): TeamAlert
    {
        if ($alert->status === 'open') {
            $alert->update(['status' => 'acknowledged', 'handled_by' => $admin->id, 'acknowledged_at' => now()]);
            $this->notifier->notify($alert->user, 'alert.acknowledged', 'L’équipe AStore s’occupe de votre alerte',
                "{$admin->name} a pris en charge votre alerte".($alert->isSerious() ? ' et va vous contacter. Restez en sécurité.' : ' et va vous contacter.'),
                $alert->order_id ? ['orderId' => $alert->order_id] : []);
        }

        return $alert;
    }

    public function resolve(TeamAlert $alert, User $admin, ?string $note): TeamAlert
    {
        $alert->update(['status' => 'resolved', 'handled_by' => $alert->handled_by ?? $admin->id, 'resolved_at' => now(), 'resolution_note' => $note]);

        return $alert;
    }

    private function notifyTeam(TeamAlert $alert): void
    {
        $who = $alert->user?->name ?? 'Quelqu’un';
        $role = ['client' => 'client', 'vendeur' => 'boutique', 'livreur' => 'livreur'][$alert->role] ?? $alert->role;
        $label = TeamAlert::KINDS[$alert->kind] ?? $alert->kind;
        $where = $alert->latitude ? ' Position : https://maps.google.com/?q='.$alert->latitude.','.$alert->longitude : '';
        $order = $alert->order ? " · commande {$alert->order->order_number}" : '';
        $body = "{$who} ({$role}, {$alert->user?->phone}){$order} : {$label}.".($alert->message ? " « {$alert->message} »" : '').$where;

        foreach (User::adminsWho('orders.manage') as $admin) {
            $this->notifier->notify($admin, $alert->isSerious() ? 'alert.sos' : 'alert.new', ($alert->isSerious() ? '🚨 ' : '⚠️ ').$label, $body, ['alertId' => $alert->id]);
        }

        // Astreinte par SMS pour les vraies urgences (même si personne n'a l'application ouverte)
        $phone = (string) config('astore.alerts.sms_to');
        if ($alert->isSerious() && $phone !== '') {
            try {
                app(SmsGateway::class)->send($phone, Str::limit("AStore URGENCE - {$body}", 600, ''));
            } catch (\Throwable $e) {
                Log::error('SMS d’astreinte non envoyé', ['error' => $e->getMessage()]);
            }
        }
    }

    public function toApi(TeamAlert $a): array
    {
        return [
            'id' => $a->id,
            'kind' => $a->kind,
            'kindLabel' => TeamAlert::KINDS[$a->kind] ?? $a->kind,
            'serious' => $a->isSerious(),
            'message' => $a->message,
            'status' => $a->status,
            'role' => $a->role,
            'user' => $a->user ? ['id' => $a->user->id, 'name' => $a->user->name, 'phone' => $a->user->phone] : null,
            'order' => $a->order ? ['id' => $a->order->id, 'number' => $a->order->order_number, 'status' => $a->order->status->value] : null,
            'position' => $a->latitude ? ['latitude' => $a->latitude, 'longitude' => $a->longitude, 'at' => $a->position_at?->toIso8601String()] : null,
            'handler' => $a->handler?->name,
            'resolutionNote' => $a->resolution_note,
            'createdAt' => $a->created_at->toIso8601String(),
            'acknowledgedAt' => $a->acknowledged_at?->toIso8601String(),
            'resolvedAt' => $a->resolved_at?->toIso8601String(),
        ];
    }
}
