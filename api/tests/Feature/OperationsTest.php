<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\TeamAlert;
use App\Models\UserNotification;
use App\Support\Communes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

/** Stock bas par produit, alertes à l'équipe, communes et horaires. */
class OperationsTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_alerte_de_stock_bas_au_seuil_choisi_une_seule_fois(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 10, stock: 10);
        $product->update(['low_stock_alert' => 8]);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();   // 9 : rien
        $this->assertFalse(UserNotification::where('user_id', $vendor->id)->where('type', 'stock.low')->exists());

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 2]])->assertCreated();   // 7 : seuil franchi
        $this->assertSame(1, UserNotification::where('user_id', $vendor->id)->where('type', 'stock.low')->count());

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();   // 6 : pas de 2e alerte
        $this->assertSame(1, UserNotification::where('user_id', $vendor->id)->where('type', 'stock.low')->count());

        // Un simple devis (calcul du total) ne prévient personne
        $product->update(['low_stock_alert' => 5]);
        $this->signIn($client)->postJson('/api/checkouts/quote', [
            'address_id' => $address->id, 'items' => [['product_id' => $product->id, 'quantity' => 2]],
            'payment_method' => 'mobile_money', 'payment_currency' => 'USD',
        ]);
        $this->assertSame(1, UserNotification::where('user_id', $vendor->id)->where('type', 'stock.low')->count());
    }

    public function test_sos_du_livreur_avec_position_et_prise_en_charge(): void
    {
        [$order] = $this->readyOrder();
        $driver = $this->makeDriver();
        $this->claimAndPickup($driver, $order);
        $admin = $this->makeAdmin();

        $id = $this->signIn($driver)->postJson('/api/alerts', [
            'kind' => 'sos', 'message' => 'On me suit', 'order_id' => $order->id, 'latitude' => -4.33, 'longitude' => 15.30,
        ])->assertCreated()->assertJsonPath('alert.serious', true)->json('alert.id');

        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'alert.sos')->exists());
        $this->postJson("/api/alerts/{$id}/position", ['latitude' => -4.34, 'longitude' => 15.29])->assertNoContent();

        // Un inconnu ne peut pas alerter sur cette commande
        [$stranger] = $this->makeClient();
        $this->signIn($stranger)->postJson('/api/alerts', ['kind' => 'dispute', 'order_id' => $order->id])->assertNotFound();

        $this->signIn($admin)->getJson('/api/admin/alerts')->assertOk()->assertJsonPath('open', 1);
        $this->postJson("/api/admin/alerts/{$id}/acknowledge")->assertOk()->assertJsonPath('status', 'acknowledged');
        $this->assertTrue(UserNotification::where('user_id', $driver->id)->where('type', 'alert.acknowledged')->exists());
        $this->postJson("/api/admin/alerts/{$id}/resolve", ['note' => 'Appelé, tout va bien'])->assertOk()->assertJsonPath('status', 'resolved');
        $this->assertEquals(-4.34, TeamAlert::find($id)->latitude);
    }

    public function test_communes_livrees_par_la_boutique_et_zones_du_livreur(): void
    {
        $this->assertSame('Ngiri-Ngiri', Communes::guess('Q. Saint-Pierre, Ngiri Ngiri'));
        $this->assertSame('Kalamu', Communes::guess('Matonge'));
        $this->assertNull(Communes::guess('quelque part'));

        $vendor = $this->makeVendor();
        $vendor->vendorProfile->update(['district' => 'Gombe', 'delivery_communes' => ['Gombe', 'Lingwala']]);
        $product = $this->makeProduct($vendor);
        [$client] = $this->makeClient();
        $far = $client->addresses()->create(['label' => 'A', 'street' => 'Av. 1', 'district' => 'Limete', 'city' => 'Kinshasa', 'latitude' => -4.33, 'longitude' => 15.31]);
        $near = $client->addresses()->create(['label' => 'B', 'street' => 'Av. 2', 'district' => 'Lingwala', 'city' => 'Kinshasa', 'latitude' => -4.32, 'longitude' => 15.30]);
        $this->assertSame('Limete', $far->commune);

        $this->checkout($client, $far, [['product_id' => $product->id, 'quantity' => 1]])->assertStatus(422);
        $checkoutId = $this->checkout($client, $near, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->assertSame('Lingwala', $order->delivery_commune);
        $this->assertSame('Gombe', $order->pickup_commune);

        // Livreur limité à Masina : la course (Gombe → Lingwala) ne lui est pas proposée
        $this->payCheckout($checkoutId);
        $this->readyByVendor($vendor, $order);
        $driver = $this->makeDriver();
        $this->signIn($driver)->putJson('/api/driver/work', ['zones' => ['Masina'], 'schedule' => []])->assertOk();
        $this->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0);
        $this->putJson('/api/driver/work', ['zones' => ['Gombe'], 'schedule' => ['1' => [['08:00', '12:00']]]])->assertOk();
        $this->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(1);

        $this->putJson('/api/driver/work', ['zones' => [], 'schedule' => ['1' => [['12:00', '08:00']]]])->assertStatus(422);
    }
}
