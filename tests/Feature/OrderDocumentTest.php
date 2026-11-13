<?php

namespace Tests\Feature;

use App\Models\Delivery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class OrderDocumentTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_client_et_le_vendeur_telechargent_le_recu(): void
    {
        [$order, $vendor, $client] = $this->readyOrder();
        [$stranger] = $this->makeClient();

        $response = $this->signIn($client)->get("/api/orders/{$order->id}/receipt")->assertOk();

        $this->assertStringStartsWith('%PDF', $response->getContent());
        $this->assertStringContainsString("recu-{$order->order_number}.pdf", $response->headers->get('Content-Disposition'));

        $this->signIn($vendor)->get("/api/orders/{$order->id}/receipt")->assertOk();
        $this->signIn($stranger)->getJson("/api/orders/{$order->id}/receipt")->assertForbidden();
    }

    public function test_pas_de_recu_pour_une_commande_non_payee(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        [$client, $address] = $this->makeClient();

        $orderId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertCreated()
            ->json('orders.0.id');

        $this->getJson("/api/orders/{$orderId}/receipt")->assertStatus(409);
    }

    public function test_photo_de_preuve_privee(): void
    {
        Storage::fake('local');
        [$order, $vendor, $client] = $this->readyOrder();
        $driver = $this->makeDriver();

        $deliveryId = $this->claimAndPickup($driver, $order);

        $this->post("/api/driver/deliveries/{$deliveryId}/proof", [
            'photo' => UploadedFile::fake()->image('remise.jpg', 2000, 1500),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('hasProofPhoto', true);

        $this->signIn($client)->get("/api/orders/{$order->id}/proof-photo")->assertOk();
        $this->signIn($vendor)->getJson("/api/orders/{$order->id}/proof-photo")->assertForbidden();
    }

    public function test_la_photo_peut_etre_rendue_obligatoire(): void
    {
        Storage::fake('local');
        config(['astore.delivery.proof_photo_required' => true]);
        [$order] = $this->readyOrder();

        $deliveryId = $this->claimAndPickup($this->makeDriver(), $order);
        $this->postJson("/api/driver/deliveries/{$deliveryId}/confirm", ['code' => $order->delivery_code])->assertStatus(422);

        $this->post("/api/driver/deliveries/{$deliveryId}/proof", [
            'photo' => UploadedFile::fake()->image('remise.jpg', 800, 600),
        ], ['Accept' => 'application/json'])->assertOk();

        $this->confirmDelivery($deliveryId, $order);
    }

    public function test_les_photos_anciennes_sont_effacees(): void
    {
        Storage::fake('local');
        [$order] = $this->readyOrder();
        $deliveryId = $this->claimAndPickup($this->makeDriver(), $order);

        $this->post("/api/driver/deliveries/{$deliveryId}/proof", [
            'photo' => UploadedFile::fake()->image('remise.jpg', 800, 600),
        ], ['Accept' => 'application/json'])->assertOk();

        $delivery = Delivery::findOrFail($deliveryId);
        $path     = $delivery->proof_photo_path;
        $delivery->update(['proof_uploaded_at' => now()->subDays(100)]);

        $this->artisan('astore:prune')->assertSuccessful();

        $this->assertNull($delivery->fresh()->proof_photo_path);
        Storage::disk('local')->assertMissing($path);
    }
}