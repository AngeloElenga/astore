<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ClientAccountTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_un_client_gere_ses_favoris(): void
    {
        $product  = $this->makeProduct($this->makeVendor());
        [$client] = $this->makeClient();

        $this->signIn($client);
        $this->putJson("/api/me/favorites/{$product->id}")->assertNoContent();
        $this->putJson("/api/me/favorites/{$product->id}")->assertNoContent();   // deux fois : toujours un seul favori

        $this->getJson('/api/me/favorites/ids')->assertOk()->assertJsonPath('ids', [$product->id]);
        $this->getJson('/api/me/favorites')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $product->id);

        $this->deleteJson("/api/me/favorites/{$product->id}")->assertNoContent();
        $this->getJson('/api/me/favorites')->assertJsonCount(0, 'data');
    }

    public function test_un_favori_qui_n_est_plus_en_vente_est_masque(): void
    {
        $product  = $this->makeProduct($this->makeVendor());
        [$client] = $this->makeClient();

        $this->signIn($client)->putJson("/api/me/favorites/{$product->id}")->assertNoContent();
        $product->update(['is_active' => false]);

        $this->getJson('/api/me/favorites')->assertJsonCount(0, 'data');
        $this->getJson('/api/me/stats')->assertJsonPath('favoritesCount', 0);
    }

    public function test_les_favoris_sont_reserves_aux_clients(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);

        $this->signIn($vendor)->putJson("/api/me/favorites/{$product->id}")->assertForbidden();
    }

    public function test_les_statistiques_du_client_sont_par_devise(): void
    {
        [$order, , $client] = $this->readyOrder();

        $this->signIn($client)->getJson('/api/me/stats')
            ->assertOk()
            ->assertJsonPath('ordersCount', 1)
            ->assertJsonPath('inProgress', 1);

        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $stats = $this->signIn($client)->getJson('/api/me/stats')->json();

        $this->assertSame(0, $stats['inProgress']);
        $this->assertEqualsWithDelta((float) $order->fresh()->charge_amount, $stats['spent']['USD'], 0.001);
        $this->assertEqualsWithDelta(0, $stats['spent']['CDF'], 0.001);
    }

    public function test_un_utilisateur_change_sa_photo_de_profil(): void
    {
        Storage::fake('public');
        [$client] = $this->makeClient();

        $this->signIn($client)->post('/api/me/avatar', [
            'avatar' => UploadedFile::fake()->image('moi.jpg', 1200, 900),
        ], ['Accept' => 'application/json'])->assertOk();

        $path = $client->fresh()->avatar;
        Storage::disk('public')->assertExists($path);

        [$width, $height] = getimagesize(Storage::disk('public')->path($path));
        $this->assertSame([400, 400], [$width, $height]);
    }
}