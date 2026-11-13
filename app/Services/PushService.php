<?php

namespace App\Services;

use App\Models\DeviceToken;
use App\Models\User;
use App\Models\UserNotification;
use App\Push\PushGateway;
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
            ['type' => $notification->type, 'notificationId' => $notification->id],
        );

        // Envoi une fois l'enregistrement validé, pour ne jamais annoncer une action annulée
        DB::afterCommit(function () use ($tokens, $notification, $data) {
            foreach ($tokens as $token) {
                try {
                    if ($this->gateway->send($token, $notification->title, $notification->body, $data) === 'invalid') {
                        DeviceToken::where('token', $token)->delete();
                    }
                } catch (\Throwable $e) {
                    report($e);   // un échec de push ne doit jamais bloquer une commande
                }
            }
        });
    }
}