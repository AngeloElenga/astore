<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\PaymentMethod;
use App\Models\PromoCode;
use App\Services\CheckoutService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ProductSaleTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_client_paie_le_prix_promo_pendant_la_promotion(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 100, Currency::Usd, 10);
        $product->update(['sale_price' => 80, 'sale_starts_at' => now()->subDay(), 'sale_ends_at' => now()->addDay()]);

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('onSale', true)
            ->assertJsonPath('finalPrice', 80)
            ->assertJsonPath('salePercent', 20);

        [$client] = $this->makeClient();
        $address  = $client->addresses()->create(['label' => 'Maison', 'street' => 'Av. 1', 'city' => 'Kinshasa', 'country' => 'RDC', 'latitude' => -4.33, 'longitude' => 15.31]);

        $order = app(CheckoutService::class)
            ->place($client, $address, [['product_id' => $product->id, 'quantity' => 1]], PaymentMethod::MobileMoney, Currency::Usd)
            ->orders->first();

        $this->assertEquals(80.0, (float) $order->subtotal);
        $this->assertEquals(4.0, (float) $order->commission_amount);   // 5 % du prix réellement payé

        // Promotion terminée : retour au prix normal
        $this->travel(2)->days();
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('onSale', false)->assertJsonPath('finalPrice', 100);
    }

    public function test_le_prix_promo_doit_etre_inferieur_au_prix(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 100, Currency::Usd, 10);

        $this->signIn($vendor)->putJson("/api/vendor/products/{$product->id}", ['sale_price' => 120])
            ->assertStatus(422)->assertJsonValidationErrors('sale_price');
    }

    public function test_un_code_promo_jamais_utilise_est_supprime_sinon_archive(): void
    {
        $vendor = $this->makeVendor();
        $code   = PromoCode::create(['code' => 'JAMAIS', 'vendor_id' => $vendor->id, 'type' => 'percent', 'value' => 10, 'currency' => 'USD', 'created_by' => $vendor->id]);

        $this->signIn($vendor)->deleteJson("/api/vendor/promo-codes/{$code->id}")->assertOk()->assertJsonPath('archived', false);
        $this->assertDatabaseMissing('promo_codes', ['id' => $code->id]);
    }
}
