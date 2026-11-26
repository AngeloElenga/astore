<?php

namespace Tests\Feature;

use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class RoutingTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function useGoogle(): void
    {
        config(['astore.routing.driver' => 'google', 'services.google_routes.key' => 'test-key']);
    }

    private function fakeRoute(int $seconds, int $withoutTraffic, int $meters = 9000): void
    {
        Http::fake(['routes.googleapis.com/*' => Http::response(['routes' => [[
            'duration' => "{$seconds}s", 'staticDuration' => "{$withoutTraffic}s", 'distanceMeters' => $meters,
        ]]])]);
    }

    public function test_par_defaut_l_estimation_simple_est_utilisee(): void
    {
        Http::fake();
        [$order] = $this->readyOrder();

        $this->claimAndPickup($this->makeDriver(), $order);
        $order->refresh();

        $this->assertSame('estimate', $order->eta_source);
        $this->assertNull($order->traffic_level);
        $this->assertNotNull($order->estimated_delivery_at);
        Http::assertNothingSent();
    }

    public function test_un_trafic_rouge_retarde_et_previent_le_client(): void
    {
        $this->useGoogle();
        $this->fakeRoute(1800, 1000);   // 80 % plus long que sans trafic
        [$order, , $client] = $this->readyOrder();

        $this->claimAndPickup($this->makeDriver(), $order);
        $order->refresh();

        $this->assertSame('red', $order->traffic_level);
        $this->assertSame('google', $order->eta_source);
        $this->assertEqualsWithDelta(30, abs(now()->diffInMinutes($order->estimated_delivery_at)), 1);
        $this->assertTrue(UserNotification::where('user_id', $client->id)->where('type', 'delivery.traffic')->exists());

        Http::assertSent(fn ($request) => $request->hasHeader('X-Goog-Api-Key', 'test-key')
            && $request['routingPreference'] === 'TRAFFIC_AWARE');
    }

    public function test_un_trafic_fluide_est_vert_sans_alerte(): void
    {
        $this->useGoogle();
        $this->fakeRoute(1050, 1000);
        [$order, , $client] = $this->readyOrder();

        $this->claimAndPickup($this->makeDriver(), $order);

        $this->assertSame('green', $order->fresh()->traffic_level);
        $this->assertFalse(UserNotification::where('user_id', $client->id)->where('type', 'delivery.traffic')->exists());
    }

    public function test_si_google_echoue_l_estimation_simple_prend_le_relais(): void
    {
        $this->useGoogle();
        Http::fake(['routes.googleapis.com/*' => Http::response(['error' => ['message' => 'quota']], 429)]);
        [$order] = $this->readyOrder();

        $this->claimAndPickup($this->makeDriver(), $order);

        $this->assertSame('estimate', $order->fresh()->eta_source);
    }

    public function test_l_heure_d_arrivee_est_recalculee_sans_exces(): void
    {
        $this->useGoogle();
        $this->fakeRoute(1200, 1000);
        [$order] = $this->readyOrder();

        $this->claimAndPickup($this->makeDriver(), $order);   // 1er appel
        Http::assertSentCount(1);

        // Moins de 5 minutes après : pas de recalcul
        $this->postJson('/api/driver/location', ['latitude' => -4.34, 'longitude' => 15.32])->assertNoContent();
        Http::assertSentCount(1);

        // 6 minutes plus tard, le livreur a bougé : recalcul
        $this->travel(6)->minutes();
        $this->postJson('/api/driver/location', ['latitude' => -4.345, 'longitude' => 15.325])->assertNoContent();
        Http::assertSentCount(2);

        // 6 minutes encore, mais le livreur n'a pas bougé : pas de recalcul
        $this->travel(6)->minutes();
        $this->postJson('/api/driver/location', ['latitude' => -4.345, 'longitude' => 15.325])->assertNoContent();
        Http::assertSentCount(2);
    }

    public function test_le_livreur_voit_le_trafic_avant_d_accepter(): void
    {
        $this->useGoogle();
        $this->fakeRoute(1600, 1000);
        [$order] = $this->readyOrder();

        $this->signIn($this->makeDriver())->getJson("/api/driver/orders/{$order->id}/route")
            ->assertOk()
            ->assertJsonPath('toPickup.level', 'red')
            ->assertJsonPath('toClient.source', 'google');
    }

    public function test_l_outil_de_test_terrain_fonctionne(): void
    {
        Http::fake();

        $this->artisan('routing:check', ['--from' => '-4.3217,15.3069', '--to' => '-4.3667,15.35'])->assertSuccessful();
    }
}
