<?php

namespace Tests\Feature;

use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

/** Chaque étape de la commande prévient les bonnes personnes, avec les détails. */
class OrderJourneyNotificationTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function has(int $userId, string $type): bool
    {
        return UserNotification::where('user_id', $userId)->where('type', $type)->exists();
    }

    public function test_tout_le_parcours_est_notifie_a_chacun(): void
    {
        $driver = $this->makeDriver();   // disponible près de la boutique avant que la commande soit prête

        [$order, $vendor, $client] = $this->readyOrder();

        // Commande prête : client prévenu, livreur proche aussi
        $this->assertTrue($this->has($client->id, 'order.acceptee'));
        $this->assertTrue($this->has($client->id, 'order.prete'));
        $this->assertTrue($this->has($driver->id, 'order.available'));

        $deliveryId = $this->claimAndPickup($driver, $order);

        // Livreur assigné : les trois acteurs, dont la feuille de route du livreur
        $this->assertTrue($this->has($client->id, 'delivery.assigned'));
        $this->assertTrue($this->has($vendor->id, 'delivery.assigned'));
        $this->assertTrue($this->has($driver->id, 'delivery.go_shop'));

        // Colis récupéré
        $this->assertTrue($this->has($client->id, 'delivery.on_the_way'));
        $this->assertTrue($this->has($vendor->id, 'order.en_livraison'));
        $this->assertTrue($this->has($driver->id, 'delivery.go_client'));

        $this->postJson("/api/driver/deliveries/{$deliveryId}/arrived")->assertOk();
        $this->assertTrue($this->has($vendor->id, 'delivery.arrived'));

        $this->confirmDelivery($deliveryId, $order);
        $this->assertTrue($this->has($client->id, 'order.livree'));
        $this->assertTrue($this->has($vendor->id, 'order.livree'));
        $this->assertTrue($this->has($driver->id, 'delivery.done'));

        // Les messages donnent les détails : numéro et articles
        $go = UserNotification::where('user_id', $driver->id)->where('type', 'delivery.go_shop')->first();
        $this->assertStringContainsString($order->order_number, $go->title);
        $this->assertStringContainsString('1×', $go->body);
    }

    public function test_l_equipe_ne_recoit_chaque_etape_que_si_l_option_est_active(): void
    {
        $admin = $this->makeAdmin();
        $this->readyOrder();
        $this->assertFalse($this->has($admin->id, 'order.prete'));

        $this->signIn($admin)->putJson('/api/admin/settings', ['notifications' => ['admin_every_step' => true]])->assertOk();
        $this->readyOrder();
        $this->assertTrue($this->has($admin->id, 'order.prete'));
    }

    public function test_le_desistement_du_livreur_previent_client_et_vendeur(): void
    {
        [$order, $vendor, $client] = $this->readyOrder();
        $driver = $this->makeDriver();

        $this->signIn($driver);
        $deliveryId = $this->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated()->json('id');
        $this->postJson("/api/driver/deliveries/{$deliveryId}/release")->assertSuccessful();

        $this->assertTrue($this->has($client->id, 'delivery.released'));
        $this->assertTrue($this->has($vendor->id, 'delivery.released'));
    }
}
