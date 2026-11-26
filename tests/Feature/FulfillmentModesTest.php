<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\Order;
use App\Services\LedgerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class FulfillmentModesTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function pay(array $body): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/checkouts', $body + [
            'payment_method' => 'mobile_money', 'payment_currency' => 'USD',
            'operator' => 'orange_money', 'phone' => '+243 81 234 5678',
        ]);
    }

    public function test_retrait_en_boutique_sans_adresse_ni_livreur(): void
    {
        config(['astore.features.store_pickup' => true]);
        $vendor = $this->makeVendor();
        $vendor->vendorProfile->update(['offers_pickup' => true, 'pickup_instructions' => 'Au fond du marché']);
        $product = $this->makeProduct($vendor, 40);
        [$client] = $this->makeClient();

        Sanctum::actingAs($client);
        $this->getJson("/api/checkouts/options?vendors={$vendor->id}")->assertOk()->assertJsonPath('data.0.modes', ['driver', 'pickup']);

        // Sans adresse : refusé en livraison, accepté en retrait
        $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]]])->assertStatus(422)->assertJsonValidationErrors('address_id');
        $id = $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]], 'fulfillment' => [$vendor->id => 'pickup']])
            ->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->assertSame('pickup', $order->fulfillment);
        $this->assertEquals(0.0, (float) $order->delivery_fee);

        // Espèces impossibles sans livreur
        $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]], 'fulfillment' => [$vendor->id => 'pickup'], 'payment_method' => 'cash'])
            ->assertStatus(422)->assertJsonValidationErrors('payment_method');

        $this->payCheckout($id);
        $this->readyByVendor($vendor, $order);

        // Les livreurs ne la voient pas
        $this->signIn($this->makeDriver())->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0);

        // Remise avec le code du client : terminée et payée à la boutique
        Sanctum::actingAs($vendor);
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $this->wrongCode($order->delivery_code)])->assertStatus(422);
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $order->delivery_code])->assertOk()->assertJsonPath('status', 'livree');

        $order->refresh();
        $this->assertNotNull($order->settled_at);
        $this->assertSame(
            (int) round(((float) $order->subtotal - (float) $order->commission_amount) * 100),
            app(LedgerService::class)->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd),
        );
    }

    public function test_livraison_par_la_boutique_qui_garde_ses_frais(): void
    {
        config(['astore.features.vendor_delivery' => true]);
        $vendor = $this->makeVendor();
        $vendor->vendorProfile->update(['offers_own_delivery' => true, 'own_delivery_fee' => ['USD' => 4, 'CDF' => 11000]]);
        $product = $this->makeProduct($vendor, 100);
        [$client, $address] = $this->makeClient();

        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]], ['fulfillment' => [$vendor->id => 'vendor']])
            ->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->assertEquals(4.0, (float) $order->delivery_fee);
        $this->payCheckout($id);
        $this->readyByVendor($vendor, $order);

        Sanctum::actingAs($vendor);
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $order->delivery_code])->assertStatus(409);   // d'abord « je pars livrer »
        $this->postJson("/api/vendor/orders/{$order->id}/ship")->assertOk()->assertJsonPath('status', 'en_livraison');
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $order->delivery_code])->assertOk();

        $order->refresh();
        $this->assertSame(
            (int) round(((float) $order->subtotal - (float) $order->commission_amount + 4) * 100),
            app(LedgerService::class)->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd),
        );
    }

    public function test_colis_volumineux_reserve_aux_vehicules_adaptes(): void
    {
        config(['astore.features.heavy_items' => true]);
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 40);   // sous le seuil « grosse commande » (réservée aux livreurs confirmés)
        $product->update(['size_class' => 'xl']);
        [$client, $address] = $this->makeClient();

        $id = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->assertSame('xl', $order->size_class);
        $this->payCheckout($id);
        $this->readyByVendor($vendor, $order);

        $moto = $this->makeDriver();
        $this->signIn($moto)->getJson('/api/driver/orders/available')->assertOk()
            ->assertJsonPath('0.lockedReason', fn ($r) => str_contains((string) $r, 'camionnette'));
        $this->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);

        $van = $this->makeDriver();
        $van->driverProfile->update(['vehicle_type' => 'camionnette']);
        $this->signIn($van)->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated();
    }

    public function test_supplement_volumineux_ajoute_aux_frais_du_livreur(): void
    {
        config(['astore.features.heavy_items' => true]);
        $vendor = $this->makeVendor();
        $normal = $this->makeProduct($vendor, 50);
        $bulky = $this->makeProduct($vendor, 50);
        $bulky->update(['size_class' => 'bulky']);
        [$client, $address] = $this->makeClient();

        $base = (float) Order::where('checkout_id', $this->checkout($client, $address, [['product_id' => $normal->id, 'quantity' => 1]])->json('id'))->value('delivery_fee');
        $big = (float) Order::where('checkout_id', $this->checkout($client, $address, [['product_id' => $bulky->id, 'quantity' => 1]])->json('id'))->value('delivery_fee');
        $this->assertEquals($base + 3, $big);
    }

    public function test_reservation_avec_acompte_pour_un_vehicule(): void
    {
        config(['astore.features.deposit_booking' => true]);
        $vendor = $this->makeVendor();
        $car = $this->makeProduct($vendor, 5000, stock: 1);
        $car->update(['deposit_percent' => 10]);
        $other = $this->makeProduct($vendor, 20);
        [$client] = $this->makeClient();
        Sanctum::actingAs($client);

        $this->getJson("/api/products/{$car->id}")->assertOk()->assertJsonPath('deposit.amount', 500);

        // Seule, sans adresse, payée en ligne
        $this->pay(['items' => [['product_id' => $car->id, 'quantity' => 1], ['product_id' => $other->id, 'quantity' => 1]]])->assertStatus(422);
        $id = $this->pay(['items' => [['product_id' => $car->id, 'quantity' => 1]]])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();

        $this->assertSame('pickup', $order->fulfillment);
        $this->assertTrue($order->is_deposit);
        $this->assertEquals(500.0, (float) $order->subtotal);
        $this->assertEquals(4500.0, (float) $order->balance_due);
        // Commission sur le prix complet (5 % de 5 000 = 250), dans la limite de l'acompte
        $this->assertEquals(250.0, (float) $order->commission_amount);

        $this->payCheckout($id);
        $this->readyByVendor($vendor, $order);
        Sanctum::actingAs($vendor);
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $order->delivery_code])->assertOk()->assertJsonPath('balanceDue', 4500);
        $this->assertSame(25000, app(LedgerService::class)->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
    }

    public function test_retrait_paye_en_especes_commission_deduite_des_gains(): void
    {
        config(['astore.features.store_pickup' => true, 'astore.cash.pickup_allowed' => true, 'astore.cash.vendor_max_debt' => ['USD' => 5, 'CDF' => 14000]]);
        $vendor = $this->makeVendor();
        $vendor->vendorProfile->update(['offers_pickup' => true]);
        $product = $this->makeProduct($vendor, 40);
        [$client] = $this->makeClient();
        Sanctum::actingAs($client);

        $id = $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]], 'fulfillment' => [$vendor->id => 'pickup'], 'payment_method' => 'cash'])
            ->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->assertSame('cash_due', $order->payment_status->value);
        $owed = (int) round(((float) $order->charge_amount - (float) $order->subtotal + (float) $order->commission_amount) * 100);

        // Plafond : une 2e commande en espèces dépasserait la dette autorisée (5 $)
        Sanctum::actingAs($client);
        $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]], 'fulfillment' => [$vendor->id => 'pickup'], 'payment_method' => 'cash'])
            ->assertStatus(422)->assertJsonValidationErrors('payment_method');

        $this->readyByVendor($vendor, $order);
        Sanctum::actingAs($vendor);
        $this->postJson("/api/vendor/orders/{$order->id}/handover", ['code' => $order->delivery_code])->assertOk();

        // La boutique a tout encaissé : elle doit la part d'AStore, déduite de ses prochains gains
        $this->assertSame(-$owed, app(LedgerService::class)->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
        $this->assertSame('paid', $order->fresh()->payment_status->value);
    }

    public function test_retrait_non_recupere_annule_et_rembourse(): void
    {
        config(['astore.features.store_pickup' => true]);
        $vendor = $this->makeVendor();
        $vendor->vendorProfile->update(['offers_pickup' => true]);
        $product = $this->makeProduct($vendor, 40, stock: 3);
        [$client] = $this->makeClient();
        Sanctum::actingAs($client);

        $id = $this->pay(['items' => [['product_id' => $product->id, 'quantity' => 1]], 'fulfillment' => [$vendor->id => 'pickup']])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->payCheckout($id);
        $this->readyByVendor($vendor, $order);

        // Trop tôt pour que la boutique annule
        $this->signIn($vendor)->postJson("/api/vendor/orders/{$order->id}/cancel", ['reason' => 'Client non venu'])->assertForbidden();

        $this->travel(73)->hours();
        $this->artisan('pickups:expire')->assertSuccessful();

        $this->assertSame('annulee', $order->fresh()->status->value);
        $this->assertSame(3, $product->fresh()->stock);
    }
}
