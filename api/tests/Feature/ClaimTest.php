<?php

namespace Tests\Feature;

use App\Models\Claim;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ClaimTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config(['astore.features.claims' => true]);
    }

    private function deliveredOrder(): array
    {
        [$order, $vendor, $client] = $this->readyOrder();
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        return [$order->fresh(), $vendor, $client];
    }

    public function test_le_parcours_complet_d_une_reclamation(): void
    {
        [$order, $vendor, $client] = $this->deliveredOrder();
        $admin = $this->makeAdmin();

        $this->signIn($client)->post("/api/orders/{$order->id}/claims", [
            'reason' => 'damaged', 'description' => 'Le sac de riz est déchiré.',
            'photos' => [UploadedFile::fake()->image('sac.jpg')],
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('status', 'open');

        // Une seule réclamation par commande
        $this->postJson("/api/orders/{$order->id}/claims", ['reason' => 'other', 'description' => 'Encore un souci ici.'])->assertStatus(409);

        $claim = Claim::firstOrFail();
        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'claim.opened')->exists());

        // La photo : visible par la boutique, pas par un autre client
        $this->signIn($vendor)->get("/api/claims/{$claim->id}/photos/0")->assertOk();
        [$other] = $this->makeClient();
        $this->signIn($other)->getJson("/api/claims/{$claim->id}/photos/0")->assertForbidden();

        $this->signIn($vendor)->postJson("/api/vendor/claims/{$claim->id}/respond", ['response' => 'Le colis était intact au départ.'])->assertOk();

        $this->signIn($admin)->postJson("/api/admin/claims/{$claim->id}/resolve", ['decision' => 'resolved', 'response' => 'Remboursement effectué.'])
            ->assertOk()->assertJsonPath('status', 'resolved');

        $this->assertTrue(UserNotification::where('user_id', $client->id)->where('type', 'claim.closed')->exists());
    }

    public function test_pas_de_reclamation_sur_une_commande_non_livree_ni_apres_le_delai(): void
    {
        [$order, , $client] = $this->readyOrder();

        $this->signIn($client)->postJson("/api/orders/{$order->id}/claims", ['reason' => 'other', 'description' => 'Pas encore reçu.'])->assertStatus(422);

        [$delivered, , $deliveredClient] = $this->deliveredOrder();
        $this->travel(4)->days();

        $this->signIn($deliveredClient)->postJson("/api/orders/{$delivered->id}/claims", ['reason' => 'other', 'description' => 'Trop tard maintenant.'])->assertStatus(422);
    }

    public function test_l_interrupteur_coupe_les_reclamations(): void
    {
        config(['astore.features.claims' => false]);
        [$order, , $client] = $this->deliveredOrder();

        $this->signIn($client)->postJson("/api/orders/{$order->id}/claims", ['reason' => 'other', 'description' => 'Un souci quelconque.'])->assertNotFound();
    }
}
