<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\DeliveryPass;
use App\Models\Order;
use App\Models\Payment;
use App\Models\UserNotification;
use App\Models\Wishlist;
use App\Services\LedgerService;
use App\Services\PaymentService;
use App\Services\PlatformSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class GrowthFeaturesTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function on(string ...$features): void
    {
        foreach ($features as $f) {
            config(["astore.features.{$f}" => true]);
        }
    }

    // ─── Fidélité ────────────────────────────────────────────────

    public function test_points_a_la_livraison_puis_bon_d_achat(): void
    {
        $this->on('loyalty');
        config(['astore.loyalty.min_redeem' => 30]);
        [$order, , $client] = $this->readyOrder(price: 40);
        $driver = $this->makeDriver();

        // Rien avant la livraison
        $this->signIn($client)->getJson('/api/me/loyalty')->assertOk()->assertJsonPath('balance', 0);

        $deliveryId = $this->claimAndPickup($driver, $order);
        $this->confirmDelivery($deliveryId, $order->fresh());

        $this->signIn($client)->getJson('/api/me/loyalty')->assertOk()->assertJsonPath('balance', 40);
        $this->assertTrue(UserNotification::where('user_id', $client->id)->where('type', 'loyalty.earned')->exists());

        $this->postJson('/api/me/loyalty/redeem', ['points' => 50])->assertStatus(422);
        $code = $this->postJson('/api/me/loyalty/redeem', ['points' => 40])->assertCreated()
            ->assertJsonPath('balance', 0)->assertJsonPath('voucher.amounts.USD', 0.4)->json('voucher.code');
        $this->getJson('/api/me/vouchers')->assertOk()->assertJsonPath('data.0.code', $code);
    }

    // ─── Abonnement livraison ────────────────────────────────────

    public function test_abonnement_livraison_remise_payee_par_astore(): void
    {
        $this->on('delivery_pass');
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 30);
        [$client, $address] = $this->makeClient();

        $passId = $this->signIn($client)->postJson('/api/me/delivery-pass', [
            'period' => 'monthly', 'currency' => 'USD', 'operator' => 'orange_money', 'phone' => '+243 81 234 5678',
        ])->assertCreated()->assertJsonPath('pass.status', 'pending')->json('pass.id');
        $payment = Payment::where('delivery_pass_id', $passId)->firstOrFail();
        app(PaymentService::class)->applyResult($payment->id, 'succeeded', (string) $payment->amount, 'USD');
        $this->assertSame(DeliveryPass::ACTIVE, DeliveryPass::find($passId)->status);

        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->assertGreaterThan(0, (float) $order->pass_discount_amount);
        $this->assertSame(1, DeliveryPass::find($passId)->deliveries_used);

        // Le livreur garde sa part complète
        $this->payCheckout($checkoutId);
        $this->readyByVendor($vendor, $order);
        $driver = $this->makeDriver();
        $deliveryId = $this->claimAndPickup($driver, $order->fresh());
        $this->confirmDelivery($deliveryId, $order->fresh());
        $order->refresh();
        $expected = (int) round(((float) $order->delivery_fee - (float) $order->delivery_commission_amount) * 100);
        $this->assertSame($expected, app(LedgerService::class)->balance(LedgerAccount::Driver, $driver->id, Currency::Usd));

        // Commande annulée : la livraison remisée est rendue
        $second = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->assertSame(2, DeliveryPass::find($passId)->deliveries_used);
        $this->travel(2)->hours();
        $this->artisan('payments:expire')->run();
        app(PaymentService::class)->expirePending();
        $this->assertSame(1, DeliveryPass::find($passId)->deliveries_used);
        $this->assertNotNull($second);
    }

    // ─── Listes d'envies ─────────────────────────────────────────

    public function test_liste_d_envies_cadeau_livre_chez_l_organisateur(): void
    {
        $this->on('wishlists');
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 20);
        [$owner, $ownerAddress] = $this->makeClient();
        [$friend, $friendAddress] = $this->makeClient();

        $code = $this->signIn($owner)->postJson('/api/me/wishlists', [
            'title' => 'Notre mariage', 'occasion' => 'wedding', 'delivery_mode' => 'owner', 'address_id' => $ownerAddress->id,
        ])->assertCreated()->json('data.code');
        $list = Wishlist::where('code', $code)->firstOrFail();
        $itemId = $this->postJson("/api/me/wishlists/{$list->id}/items", ['product_id' => $product->id, 'quantity' => 1])
            ->assertCreated()->json('data.items.0.id');

        // Page publique (vue par un invité) : l'adresse reste cachée
        $this->signIn($friend)->getJson("/api/wishlists/{$code}")->assertOk()->assertJsonPath('data.items.0.remaining', 1)->assertJsonMissingPath('data.addressId');

        // L'ami offre l'article, sans choisir d'adresse
        $checkoutId = $this->checkout($friend, $friendAddress, [['product_id' => $product->id, 'quantity' => 1, 'wishlist_item_id' => $itemId]],
            ['address_id' => null])->assertCreated()->json('id');
        $this->payCheckout($checkoutId);
        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->assertSame($owner->id, (int) $order->gift_for_user_id);
        $this->assertSame($ownerAddress->street, $order->delivery_street);
        $this->assertTrue(UserNotification::where('user_id', $owner->id)->where('type', 'wishlist.gift')->exists());

        // L'acheteur ne voit pas l'adresse de l'organisateur
        $this->signIn($friend)->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('deliveryAddress.street', null);

        // Déjà offert : plus possible
        $this->getJson("/api/wishlists/{$code}")->assertOk()->assertJsonPath('data.items.0.remaining', 0);
        $this->checkout($friend, $friendAddress, [['product_id' => $product->id, 'quantity' => 1, 'wishlist_item_id' => $itemId]])->assertStatus(422);
    }

    // ─── Niveaux et bonus des livreurs ───────────────────────────

    public function test_niveau_du_livreur_et_bonus_de_pluie(): void
    {
        $this->on('driver_levels', 'surge_bonus');
        config(['astore.driver_levels.levels' => [
            ['code' => 'debutant', 'name' => 'Débutant', 'deliveries' => 0, 'rating' => 0, 'hold_hours' => null, 'priority_seconds' => 120],
            ['code' => 'confirme', 'name' => 'Confirmé', 'deliveries' => 1, 'rating' => 4.0, 'hold_hours' => 0, 'priority_seconds' => 0],
        ], 'astore.surge.windows' => []]);
        app(PlatformSettings::class)->update(['surge' => ['rain_until' => now()->addHours(2)->toIso8601String()]]);

        [$order] = $this->readyOrder(price: 30);
        $driver = $this->makeDriver();

        // Débutant : la course n'apparaît qu'après 2 minutes
        $this->signIn($driver)->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0);
        $this->travel(3)->minutes();
        $this->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(1)
            ->assertJsonPath('0.bonus.amount', 1)->assertJsonPath('0.bonus.reason', 'Pluie');

        $deliveryId = $this->claimAndPickup($driver, $order);
        $this->assertEquals(1.0, (float) $order->fresh()->driver_bonus);
        $this->confirmDelivery($deliveryId, $order->fresh());

        $order->refresh();
        $share = (int) round(((float) $order->delivery_fee - (float) $order->delivery_commission_amount) * 100);
        $this->assertSame($share + 100, app(LedgerService::class)->balance(LedgerAccount::Driver, $driver->id, Currency::Usd));
        $this->assertSame('confirme', $driver->driverProfile->fresh()->level);
        $this->signIn($driver)->getJson('/api/driver/level')->assertOk()->assertJsonPath('level.code', 'confirme');
    }
}
