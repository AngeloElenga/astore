<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderStatus;
use App\Enums\PayoutType;
use App\Models\Payout;
use App\Services\LedgerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class DeliveryFailureTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_client_absent_colis_rendu_rembourse_sans_les_frais_et_livreur_paye(): void
    {
        [$order, $vendor, $client, $product] = $this->readyOrder();
        $stockBefore = $product->fresh()->stock;
        $driver = $this->makeDriver();
        $deliveryId = $this->claimAndPickup($driver, $order);

        $this->signIn($driver)->postJson("/api/driver/deliveries/{$deliveryId}/fail", ['reason' => 'client_absent', 'note' => 'Personne ne répond'])
            ->assertOk()->assertJsonPath('status', 'retour');

        // La boutique confirme le retour : commande annulée, stock remis
        $this->signIn($vendor)->postJson("/api/vendor/orders/{$order->id}/return-received")->assertOk()->assertJsonPath('status', 'annulee');
        $this->assertSame($stockBefore + 1, $product->fresh()->stock);

        // Client remboursé hors frais de livraison
        $order->refresh();
        $refund = Payout::where('order_id', $order->id)->where('type', PayoutType::Refund->value)->firstOrFail();
        $this->assertEqualsWithDelta((float) $order->charge_amount - (float) $order->delivery_fee, (float) $refund->amount, 0.01);

        // Le livreur est payé pour la course ; le client a une livraison ratée de plus
        $this->assertGreaterThan(0, app(LedgerService::class)->balance(LedgerAccount::Driver, $driver->id, Currency::Usd));
        $this->assertSame(1, $client->fresh()->failed_deliveries);
    }

    public function test_apres_plusieurs_livraisons_ratees_plus_d_especes(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        [$client, $address] = $this->makeClient();
        $client->forceFill(['failed_deliveries' => 2])->save();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]], ['payment_method' => 'cash'])
            ->assertStatus(422)->assertJsonValidationErrors('payment_method');
    }

    public function test_remise_trop_loin_refusee_sans_photo(): void
    {
        Storage::fake('local');
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['features' => ['handover_geofence' => true]])->assertOk();

        [$order] = $this->readyOrder();
        $driver = $this->makeDriver();
        $deliveryId = $this->claimAndPickup($driver, $order);

        // À plusieurs kilomètres de l'adresse du client : refusé
        $this->signIn($driver)->postJson("/api/driver/deliveries/{$deliveryId}/confirm", [
            'code' => $order->delivery_code, 'latitude' => -4.30, 'longitude' => 15.20,
        ])->assertStatus(422);

        // Avec une photo de la remise : accepté, mais signalé à l'équipe
        $this->post("/api/driver/deliveries/{$deliveryId}/proof", ['photo' => UploadedFile::fake()->image('remise.jpg')], ['Accept' => 'application/json'])->assertOk();
        $this->postJson("/api/driver/deliveries/{$deliveryId}/confirm", [
            'code' => $order->delivery_code, 'latitude' => -4.30, 'longitude' => 15.20,
        ])->assertOk()->assertJsonPath('handoverFlagged', true);
    }

    public function test_colis_perdu_client_rembourse_boutique_indemnisee(): void
    {
        [$order, $vendor] = $this->readyOrder();
        $this->claimAndPickup($this->makeDriver(), $order);

        $this->signIn($this->makeAdmin())->postJson("/api/admin/orders/{$order->id}/declare-lost", ['reason' => 'Moto accidentée, colis détruit'])
            ->assertOk()->assertJsonPath('status', OrderStatus::Annulee->value);

        $this->assertTrue(Payout::where('order_id', $order->id)->where('type', PayoutType::Refund->value)->exists());
        $this->assertGreaterThan(0, app(LedgerService::class)->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
    }

    public function test_liste_des_boutiques_et_vues_produit(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        $this->makeVendor();   // boutique sans produit : pas listée

        $this->getJson('/api/vendors')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $vendor->id);

        $this->getJson("/api/products/{$product->id}")->assertOk();
        $this->getJson("/api/products/{$product->id}")->assertOk();   // même visiteur : compté une fois
        $this->assertSame(1, $product->fresh()->views_count);
    }
}
