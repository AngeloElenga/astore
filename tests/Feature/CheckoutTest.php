<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Models\ExchangeRate;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_un_panier_cree_des_commandes_non_payees_et_reserve_le_stock(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35, Currency::Usd, 10);
        [$client, $address] = $this->makeClient();

        $response = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 2]])->assertCreated();

        $response->assertJsonPath('status', 'pending_payment')
            ->assertJsonPath('orders.0.paymentStatus', 'unpaid');

        $this->assertEqualsWithDelta(1.4, $response->json('clientFee'), 0.001);   // 2 % de 70 USD
        $this->assertSame(8, $product->fresh()->stock);
    }

    public function test_les_petits_paniers_paient_les_frais_minimum(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 4);
        [$client, $address] = $this->makeClient();

        $response = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();

        $this->assertEqualsWithDelta(0.3, $response->json('clientFee'), 0.001);   // 2 % ferait 0,08
    }

    public function test_un_panier_mixte_paye_en_francs_est_converti_au_taux_verrouille(): void
    {
        $this->setRate(2800);
        $vendor = $this->makeVendor();
        $usd    = $this->makeProduct($vendor, 35, Currency::Usd);
        $cdf    = $this->makeProduct($vendor, 25000, Currency::Cdf);
        [$client, $address] = $this->makeClient();

        $response = $this->checkout($client, $address, [
            ['product_id' => $usd->id, 'quantity' => 1],
            ['product_id' => $cdf->id, 'quantity' => 1],
        ], ['payment_currency' => 'CDF'])->assertCreated();

        $this->assertEqualsWithDelta(2800, $response->json('exchangeRate'), 0.001);
        $this->assertEqualsWithDelta(123000, $response->json('subtotal'), 0.01);   // 35 × 2800 + 25 000
        $this->assertEqualsWithDelta(2460, $response->json('clientFee'), 0.01);    // 2 % de 123 000
        $this->assertCount(2, $response->json('orders'));
        $this->assertEqualsWithDelta($response->json('total'), (float) Order::sum('charge_amount'), 0.01);
    }

    public function test_un_panier_mixte_sans_taux_est_refuse(): void
    {
        $vendor = $this->makeVendor();
        $usd    = $this->makeProduct($vendor, 35, Currency::Usd);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $usd->id, 'quantity' => 1]], ['payment_currency' => 'CDF'])
            ->assertStatus(409);
    }

    public function test_un_taux_perime_est_refuse(): void
    {
        $this->setRate();
        ExchangeRate::query()->update(['created_at' => now()->subDays(3)]);
        $vendor = $this->makeVendor();
        $usd    = $this->makeProduct($vendor, 35, Currency::Usd);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $usd->id, 'quantity' => 1]], ['payment_currency' => 'CDF'])
            ->assertStatus(409);
    }

    public function test_stock_insuffisant_ne_change_rien(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35, Currency::Usd, 10);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 99]])->assertStatus(422);

        $this->assertSame(10, $product->fresh()->stock);
        $this->assertSame(0, Order::count());
    }

    public function test_un_produit_d_un_vendeur_non_valide_n_est_pas_commandable(): void
    {
        $vendor  = $this->makeVendor(validated: false);
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertStatus(422);
    }

    public function test_les_especes_sont_limitees_et_reservees_a_une_seule_devise(): void
    {
        $this->setRate();
        $vendor = $this->makeVendor();
        $usd    = $this->makeProduct($vendor, 35, Currency::Usd);
        $cdf    = $this->makeProduct($vendor, 25000, Currency::Cdf);
        [$client, $address] = $this->makeClient();

        // 3 × 35 USD dépasse la limite de 50 USD par commande
        $this->checkout($client, $address, [['product_id' => $usd->id, 'quantity' => 3]], ['payment_method' => 'cash'])
            ->assertStatus(422);

        // Panier en deux devises : pas d'espèces
        $this->checkout($client, $address, [
            ['product_id' => $usd->id, 'quantity' => 1],
            ['product_id' => $cdf->id, 'quantity' => 1],
        ], ['payment_method' => 'cash'])->assertStatus(422);
    }

    public function test_la_commission_suit_les_reglages_de_l_admin(): void
    {
        $admin   = $this->makeAdmin();
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35);
        [$client, $address] = $this->makeClient();

        $this->signIn($admin)->putJson('/api/admin/settings', ['fees' => ['vendor_percent' => 10]])->assertOk();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();

        $this->assertSame('3.50', Order::first()->commission_amount);
    }

    public function test_une_commande_non_payee_est_invisible_pour_le_vendeur(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $orderId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertCreated()
            ->json('orders.0.id');

        $this->signIn($vendor);
        $this->getJson('/api/vendor/orders')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/vendor/orders/{$orderId}")->assertForbidden();
        $this->postJson("/api/vendor/orders/{$orderId}/accept")->assertForbidden();
    }

    public function test_le_devis_donne_le_total_sans_rien_enregistrer(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35, Currency::Usd, 10);
        [$client, $address] = $this->makeClient();

        $this->signIn($client)->postJson('/api/checkouts/quote', [
            'address_id'       => $address->id,
            'items'            => [['product_id' => $product->id, 'quantity' => 2]],
            'payment_method'   => 'mobile_money',
            'payment_currency' => 'USD',
        ])
            ->assertOk()
            ->assertJsonMissingPath('id')
            ->assertJsonPath('subtotal', 70);

        $this->assertSame(0, Order::count());
        $this->assertSame(0, \App\Models\Checkout::count());
        $this->assertSame(10, $product->fresh()->stock);
    }

    public function test_le_vendeur_cherche_et_filtre_ses_produits(): void
    {
        $vendor = $this->makeVendor();
        $rice   = $this->makeProduct($vendor);
        $oil    = $this->makeProduct($vendor);
        $rice->update(['name' => 'Sac de riz']);
        $oil->update(['name' => 'Huile', 'is_active' => false]);

        $this->signIn($vendor);
        $this->getJson('/api/vendor/products?search=riz')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $rice->id);
        $this->getJson('/api/vendor/products?status=inactive')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $oil->id);
        $this->getJson("/api/vendor/products/{$rice->id}")->assertOk()->assertJsonPath('gallery', []);
    }
}