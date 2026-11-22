<?php

namespace Tests\Feature;

use App\Events\NotificationCreated;
use App\Events\OrderReadyForDrivers;
use App\Services\Notifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class RealtimeTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_rien_n_est_diffuse_tant_que_le_temps_reel_est_eteint(): void
    {
        Event::fake([NotificationCreated::class]);
        [$client] = $this->makeClient();

        app(Notifier::class)->notify($client, 'test', 'Titre', 'Texte');

        Event::assertNotDispatched(NotificationCreated::class);
    }

    public function test_une_notification_et_une_commande_prete_sont_diffusees(): void
    {
        config(['broadcasting.default' => 'reverb', 'astore.features.realtime' => true]);
        Event::fake([NotificationCreated::class, OrderReadyForDrivers::class]);

        [$client] = $this->makeClient();
        app(Notifier::class)->notify($client, 'test', 'Titre', 'Texte');
        Event::assertDispatched(NotificationCreated::class, fn ($e) => $e->notification->user_id === $client->id);

        $this->readyOrder();
        Event::assertDispatched(OrderReadyForDrivers::class);
    }
}
