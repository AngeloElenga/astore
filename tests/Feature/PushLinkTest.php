<?php

namespace Tests\Feature;

use App\Models\UserNotification;
use App\Services\PushService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

/** Toucher une notification poussée ouvre la bonne page, selon le rôle. */
class PushLinkTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function link($user, string $type, array $data = []): string
    {
        $n = UserNotification::create(['user_id' => $user->id, 'type' => $type, 'title' => 't', 'body' => 'b', 'data' => $data]);

        return app(PushService::class)->link($user, $n);
    }

    public function test_chaque_role_arrive_sur_sa_page(): void
    {
        [$client] = $this->makeClient();
        $vendor   = $this->makeVendor();
        $driver   = $this->makeDriver();
        $admin    = $this->makeAdmin();

        $this->assertSame('/suivi/7', $this->link($client, 'delivery.on_the_way', ['orderId' => 7]));
        $this->assertSame('/vendeur/commandes/7', $this->link($vendor, 'order.new', ['orderId' => 7]));
        $this->assertSame('/livreur/livraisons', $this->link($driver, 'order.available', ['orderId' => 7]));
        $this->assertSame('/livreur/en-cours', $this->link($driver, 'delivery.go_shop', ['orderId' => 7]));
        $this->assertSame('/admin/messages', $this->link($admin, 'contact.new'));
        $this->assertSame('/notifications', $this->link($client, 'rating.received'));
    }
}
