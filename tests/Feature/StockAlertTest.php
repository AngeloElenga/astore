<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Models\Order;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class StockAlertTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function alertsFor(int $userId): int
    {
        return UserNotification::where('user_id', $userId)->where('type', 'stock.back')->count();
    }

    public function test_le_client_est_prevenu_quand_le_vendeur_remet_du_stock(): void
    {
        $vendor   = $this->makeVendor();
        $product  = $this->makeProduct($vendor, 35, Currency::Usd, 0);
        [$client] = $this->makeClient();

        $this->signIn($client)->putJson("/api/products/{$product->id}/stock-alert")->assertNoContent();
        $this->getJson('/api/me/stock-alerts/ids')->assertJsonPath('ids', [$product->id]);

        $this->signIn($vendor)->putJson("/api/vendor/products/{$product->id}", ['stock' => 5])->assertOk();

        $this->assertSame(1, $this->alertsFor($client->id));
        $this->assertSame(0, DB::table('stock_alerts')->count());   // l'alerte ne sert qu'une fois

        // Un nouveau changement de stock ne prévient plus personne
        $this->putJson("/api/vendor/products/{$product->id}", ['stock' => 0])->assertOk();
        $this->putJson("/api/vendor/products/{$product->id}", ['stock' => 3])->assertOk();
        $this->assertSame(1, $this->alertsFor($client->id));
    }

    public function test_pas_d_alerte_sur_un_produit_en_stock_ni_pour_un_vendeur(): void
    {
        $vendor   = $this->makeVendor();
        $product  = $this->makeProduct($vendor, 35, Currency::Usd, 4);
        [$client] = $this->makeClient();

        $this->signIn($client)->putJson("/api/products/{$product->id}/stock-alert")->assertStatus(409);
        $this->signIn($vendor)->putJson("/api/products/{$product->id}/stock-alert")->assertForbidden();
    }

    public function test_une_commande_annulee_previent_le_client_qui_attendait(): void
    {
        $product = $this->makeProduct($this->makeVendor(), 35, Currency::Usd, 1);
        [$buyer, $address] = $this->makeClient();
        [$waiting] = $this->makeClient();

        // Le premier client achète le dernier article
        $checkoutId = $this->checkout($buyer, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->payCheckout($checkoutId);
        $order = Order::firstOrFail();

        $this->signIn($waiting)->putJson("/api/products/{$product->id}/stock-alert")->assertNoContent();

        // Il annule : l'article revient en stock
        $this->signIn($buyer)->postJson("/api/orders/{$order->id}/cancel", [])->assertOk();

        $this->assertSame(1, $product->fresh()->stock);
        $this->assertSame(1, $this->alertsFor($waiting->id));
    }
}