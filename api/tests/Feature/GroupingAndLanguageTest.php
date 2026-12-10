<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\Delivery;
use App\Models\GroupBuy;
use App\Models\Order;
use App\Models\Payout;
use App\Models\UserNotification;
use App\Services\Notifier;
use App\Support\Translate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class GroupingAndLanguageTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    protected function tearDown(): void
    {
        Translate::setCurrent(null);
        parent::tearDown();
    }

    // ─── Notifications dans la langue du client ─────────────────

    public function test_les_notifications_suivent_la_langue_choisie_sur_le_site(): void
    {
        [$client] = $this->makeClient();
        $this->assertSame('fr', $client->fresh()->locale);

        app(Notifier::class)->notify($client, 'order.acceptee', 'Commande CMD-1 acceptée',
            'Boutique Test a accepté votre commande (2× Riz) et va la préparer.');

        // Le site envoie la langue : elle est mémorisée et la notification est traduite
        $this->signIn($client)->withHeader('X-Locale', 'ln')->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.title', 'Commande CMD-1 endimami')
            ->assertJsonPath('data.0.body', 'Boutique Test andimi commande na yo (2× Riz) mpe akobongisa yango.');
        $this->assertSame('ln', $client->fresh()->locale);

        $this->withHeader('X-Locale', 'sw')->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.title', 'Agizo CMD-1 limekubaliwa');

        // Texte inconnu : il reste en français, sans erreur
        $this->assertSame('Bonjour tout le monde.', Translate::text('Bonjour tout le monde.', 'ln'));
        $this->assertSame('Ntina mosusu.', Translate::text('Autre raison.', 'ln'));
    }

    // ─── Livraison groupée ────────────────────────────────────────

    public function test_livraison_groupee_un_livreur_frais_reduits_un_seul_code(): void
    {
        $shopA = $this->makeVendor();
        $shopB = $this->makeVendor();
        $a = $this->makeProduct($shopA, 20);
        $b = $this->makeProduct($shopB, 15);
        [$client, $address] = $this->makeClient();
        $driver = $this->makeDriver();
        $items = [['product_id' => $a->id, 'quantity' => 1], ['product_id' => $b->id, 'quantity' => 1]];

        // Le devis annonce l'option et l'économie
        $quote = $this->signIn($client)->postJson('/api/checkouts/quote', [
            'address_id' => $address->id, 'items' => $items, 'payment_method' => 'mobile_money', 'payment_currency' => 'USD',
        ])->assertOk();
        $this->assertTrue($quote->json('groupedDelivery.possible'));
        $this->assertGreaterThan(0, $quote->json('groupedDelivery.saving'));
        $normalFees = (float) $quote->json('deliveryFee');

        $checkoutId = $this->checkout($client, $address, $items, ['grouped_delivery' => true])->assertCreated()->json('id');
        $this->payCheckout($checkoutId);

        $orders = Order::where('checkout_id', $checkoutId)->orderBy('id')->get();
        $this->assertCount(2, $orders);
        $this->assertSame($checkoutId, $orders[0]->delivery_group);
        $this->assertSame($orders[0]->delivery_code, $orders[1]->delivery_code);
        $this->assertLessThan($normalFees, (float) $orders->sum('delivery_fee'));

        // Une seule boutique prête : la course n'est pas encore proposée
        $first = $orders->firstWhere('vendor_id', $shopA->id);
        $second = $orders->firstWhere('vendor_id', $shopB->id);
        $this->readyByVendor($shopA, $first);
        $this->signIn($driver)->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0);

        // Les deux prêtes : une seule ligne, et le livreur prend tout
        $this->readyByVendor($shopB, $second);
        $this->signIn($driver)->getJson('/api/driver/orders/available')->assertOk()
            ->assertJsonCount(1)->assertJsonPath('0.deliveryGroup.size', 2);

        $this->postJson("/api/driver/orders/{$first->id}/claim")->assertCreated();
        $this->assertSame(2, Delivery::where('driver_id', $driver->id)->count());
        $this->assertSame($driver->id, (int) $second->fresh()->driver_id);

        // Le client reçoit un seul message « livreur trouvé »
        $this->assertSame(1, UserNotification::where('user_id', $client->id)->where('type', 'delivery.assigned')->count());
    }

    public function test_livraison_groupee_refusee_si_boutiques_trop_loin(): void
    {
        $shopA = $this->makeVendor();
        $shopB = $this->makeVendor();
        $shopB->vendorProfile->forceFill(['latitude' => -4.40, 'longitude' => 15.25])->save();
        [$client, $address] = $this->makeClient();
        $items = [
            ['product_id' => $this->makeProduct($shopA, 20)->id, 'quantity' => 1],
            ['product_id' => $this->makeProduct($shopB, 15)->id, 'quantity' => 1],
        ];

        $this->checkout($client, $address, $items, ['grouped_delivery' => true])
            ->assertStatus(422)->assertJsonValidationErrors('grouped_delivery');
        $this->checkout($client, $address, $items)->assertCreated();
    }

    public function test_une_boutique_lente_ne_bloque_pas_la_course_au_dela_du_delai(): void
    {
        $shopA = $this->makeVendor();
        $shopB = $this->makeVendor();
        [$client, $address] = $this->makeClient();
        $driver = $this->makeDriver();
        $checkoutId = $this->checkout($client, $address, [
            ['product_id' => $this->makeProduct($shopA, 20)->id, 'quantity' => 1],
            ['product_id' => $this->makeProduct($shopB, 15)->id, 'quantity' => 1],
        ], ['grouped_delivery' => true])->assertCreated()->json('id');
        $this->payCheckout($checkoutId);

        $ready = Order::where('checkout_id', $checkoutId)->where('vendor_id', $shopA->id)->firstOrFail();
        $this->readyByVendor($shopA, $ready);

        $this->travel(50)->minutes();
        $this->artisan('deliveries:release-groups')->assertSuccessful();

        $this->signIn($driver)->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(1)
            ->assertJsonPath('0.id', $ready->id);
    }

    // ─── Achat groupé ─────────────────────────────────────────────

    public function test_achat_groupe_complet_les_commandes_partent_chez_le_vendeur(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 30);
        $product->update(['group_price' => 22, 'group_size' => 2, 'group_hours' => 24]);
        [$alice, $aliceAddress] = $this->makeClient();
        [$bob, $bobAddress] = $this->makeClient();

        // Espèces refusées : l'achat groupé se paie d'avance
        $this->checkout($alice, $aliceAddress, [['product_id' => $product->id, 'quantity' => 1, 'group_buy' => 'new']], ['payment_method' => 'cash'])
            ->assertStatus(422);

        $checkoutA = $this->checkout($alice, $aliceAddress, [['product_id' => $product->id, 'quantity' => 1, 'group_buy' => 'new']])
            ->assertCreated()->json('id');
        $this->payCheckout($checkoutA);

        $orderA = Order::where('checkout_id', $checkoutA)->firstOrFail();
        $this->assertTrue($orderA->group_hold);
        $this->assertEquals(22.0, (float) $orderA->items()->first()->unit_price);
        $group = GroupBuy::firstOrFail();

        // Le vendeur ne voit pas encore la commande
        $this->signIn($vendor)->getJson('/api/vendor/orders')->assertOk()->assertJsonCount(0, 'data');
        $this->assertFalse(UserNotification::where('user_id', $vendor->id)->where('type', 'order.new')->exists());

        // Page publique du groupe
        $this->getJson("/api/group-buys/{$group->code}")->assertOk()
            ->assertJsonPath('data.joined', 1)->assertJsonPath('data.target', 2);

        // Alice ne peut pas rejoindre deux fois son propre groupe
        $this->checkout($alice, $aliceAddress, [['product_id' => $product->id, 'quantity' => 1, 'group_buy' => $group->code]])->assertStatus(422);

        // Bob complète le groupe
        $checkoutB = $this->checkout($bob, $bobAddress, [['product_id' => $product->id, 'quantity' => 1, 'group_buy' => $group->code]])
            ->assertCreated()->json('id');
        $this->payCheckout($checkoutB);

        $this->assertSame(GroupBuy::COMPLETED, $group->fresh()->status);
        $this->assertFalse($orderA->fresh()->group_hold);
        $this->signIn($vendor)->getJson('/api/vendor/orders')->assertOk()->assertJsonCount(2, 'data');
        $this->assertSame(2, UserNotification::where('user_id', $vendor->id)->where('type', 'order.new')->count());
        $this->assertTrue(UserNotification::where('user_id', $alice->id)->where('type', 'group.completed')->exists());
    }

    public function test_achat_groupe_incomplet_rembourse_a_la_fin_du_delai(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 30, stock: 10);
        $product->update(['group_price' => 22, 'group_size' => 3, 'group_hours' => 12]);
        [$alice, $address] = $this->makeClient();

        $checkoutId = $this->checkout($alice, $address, [['product_id' => $product->id, 'quantity' => 2, 'group_buy' => 'new']])
            ->assertCreated()->json('id');
        $this->payCheckout($checkoutId);
        $this->assertSame(8, $product->fresh()->stock);

        $this->travel(13)->hours();
        $this->artisan('group-buys:expire')->assertSuccessful();

        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();
        $this->assertSame(GroupBuy::EXPIRED, GroupBuy::firstOrFail()->status);
        $this->assertSame(OrderStatus::Annulee, $order->status);
        $this->assertSame(10, $product->fresh()->stock);
        $this->assertTrue(Payout::where('type', 'refund')->exists());
        // Le vendeur n'a jamais été dérangé
        $this->assertFalse(UserNotification::where('user_id', $vendor->id)->exists());
    }
}
