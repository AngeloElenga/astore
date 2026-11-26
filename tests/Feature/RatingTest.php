<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\Rating;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class RatingTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    /** @return array{0: Order, 1: User, 2: User, 3: User, 4: Product} */
    private function delivered(): array
    {
        [$order, $vendor, $client, $product] = $this->readyOrder();
        $driver = $this->makeDriver();
        $this->confirmDelivery($this->claimAndPickup($driver, $order), $order);

        return [$order->fresh(), $vendor, $client, $driver, $product];
    }

    public function test_le_client_note_le_vendeur_le_livreur_et_le_produit(): void
    {
        [$order, $vendor, $client, $driver, $product] = $this->delivered();

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", [
            'ratings' => [
                ['target' => 'vendeur', 'score' => 5, 'comment' => 'Très bien emballé'],
                ['target' => 'livreur', 'score' => 4],
            ],
            'products' => [['product_id' => $product->id, 'score' => 5, 'comment' => 'Conforme à la photo']],
        ])->assertCreated();

        $this->assertEquals(5.0, (float) $vendor->fresh()->rating_average);
        $this->assertSame(1, $vendor->fresh()->rating_count);
        $this->assertEquals(4.0, (float) $driver->fresh()->rating_average);
        $this->assertEquals(5.0, (float) $product->fresh()->rating_average);
        $this->assertSame(1, $product->fresh()->reviews_count);

        $this->getJson("/api/products/{$product->id}/reviews")->assertOk()->assertJsonCount(1, 'data');
        // $this->getJson("/api/vendors/{$vendor->id}")->assertOk()->assertJsonPath('rating.count', 1);
        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'rating.received')->exists());
    }

    public function test_le_vendeur_et_le_livreur_notent_le_client(): void
    {
        [$order, $vendor, $client, $driver] = $this->delivered();

        $this->signIn($vendor)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'client', 'score' => 5]]])
            ->assertCreated();
        $this->signIn($driver)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'client', 'score' => 3, 'comment' => 'A mis du temps à sortir']]])
            ->assertCreated();

        $this->assertEquals(4.0, (float) $client->fresh()->rating_average);
        $this->assertSame(2, $client->fresh()->rating_count);
    }

    public function test_on_ne_peut_pas_noter_avant_la_livraison(): void
    {
        [$order, , $client] = $this->readyOrder();

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 5]]])
            ->assertForbidden();
    }

    public function test_une_seule_note_par_personne_et_par_commande(): void
    {
        [$order, , $client] = $this->delivered();
        $payload = ['ratings' => [['target' => 'vendeur', 'score' => 5]]];

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", $payload)->assertCreated();
        $this->postJson("/api/orders/{$order->id}/ratings", $payload)->assertStatus(422);
    }

    public function test_un_inconnu_ne_peut_pas_noter(): void
    {
        [$order] = $this->delivered();
        [$stranger] = $this->makeClient();

        $this->signIn($stranger)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 5]]])
            ->assertForbidden();
    }

    public function test_le_delai_pour_noter_est_limite(): void
    {
        [$order, , $client] = $this->delivered();

        OrderStatusHistory::where('order_id', $order->id)->where('status', 'livree')->update(['created_at' => now()->subDays(8)]);

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 5]]])
            ->assertStatus(422);
    }

    public function test_les_notes_invalides_sont_refusees(): void
    {
        [$order, $vendor, $client, , $product] = $this->delivered();

        $this->signIn($client);
        $this->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'client', 'score' => 5]]])->assertStatus(422);   // se noter soi-même
        $this->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 6]]])->assertStatus(422);   // note hors limites
        $this->postJson("/api/orders/{$order->id}/ratings", ['products' => [['product_id' => 999999, 'score' => 5]]])->assertStatus(422); // produit étranger

        $this->signIn($vendor)->postJson("/api/orders/{$order->id}/ratings", [
            'products' => [['product_id' => $product->id, 'score' => 5]],
        ])->assertStatus(422);   // seul le client commente les produits
    }

    public function test_l_admin_masque_une_note_et_la_moyenne_se_recalcule(): void
    {
        [$order, $vendor, $client] = $this->delivered();
        $admin = $this->makeAdmin();

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 1, 'comment' => 'Abusif']]])
            ->assertCreated();

        $rating = Rating::firstOrFail();

        $this->signIn($admin)->patchJson("/api/admin/ratings/{$rating->id}", ['hidden' => true])->assertOk();

        $this->assertSame(0, $vendor->fresh()->rating_count);
        $this->assertNull($vendor->fresh()->rating_average);
    }

    public function test_une_moyenne_trop_basse_alerte_l_admin(): void
    {
        [$order, $vendor, $client] = $this->delivered();
        $admin = $this->makeAdmin();

        for ($i = 0; $i < 10; $i++) {
            $fake = $this->makeUser(UserRole::Client);
            Rating::create(['order_id' => $order->id, 'rater_id' => $fake->id, 'ratee_id' => $vendor->id, 'ratee_role' => 'vendeur', 'score' => 2]);
        }

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", ['ratings' => [['target' => 'vendeur', 'score' => 1]]])
            ->assertCreated();

        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'rating.alert')->exists());
    }
}
