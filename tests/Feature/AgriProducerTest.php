<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Models\OrderItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class AgriProducerTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_un_produit_recolte_aujourd_hui_est_frais_du_jour(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 10);

        $this->signIn($vendor)
            ->putJson("/api/vendor/products/{$product->id}", ['harvested_at' => now()->toDateString(), 'season_months' => [now()->month]])
            ->assertOk();

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('freshToday', true)
            ->assertJsonPath('inSeason', true)
            ->assertJsonPath('seasonMonths', [now()->month]);
    }

    public function test_une_date_de_recolte_dans_le_futur_est_refusee(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 10);

        $this->signIn($vendor)
            ->putJson("/api/vendor/products/{$product->id}", ['harvested_at' => now()->addDays(3)->toDateString()])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('harvested_at');
    }

    public function test_un_produit_hors_saison_ne_peut_pas_etre_commande(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 10);
        $product->update(['season_months' => [(now()->month % 12) + 1]]);
        [$client, $address] = $this->makeClient();

        $this->getJson("/api/products/{$product->id}")->assertOk()->assertJsonPath('inSeason', false);

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items');
        $this->assertSame(10, $product->fresh()->stock);
    }

    public function test_la_quantite_minimale_est_respectee(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 100);
        $product->update(['min_order_qty' => 5]);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 4]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items');

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 5]])->assertCreated();
    }

    public function test_le_prix_de_gros_s_applique_a_partir_du_seuil(): void
    {
        $vendor = $this->makeVendor();
        $small = $this->makeProduct($vendor, 2, Currency::Usd, 200);
        $big = $this->makeProduct($vendor, 2, Currency::Usd, 200);
        $small->update(['bulk_price' => 1.5, 'bulk_min_qty' => 20]);
        $big->update(['bulk_price' => 1.5, 'bulk_min_qty' => 20]);
        [$client, $address] = $this->makeClient();

        $this->checkout($client, $address, [['product_id' => $small->id, 'quantity' => 19]])->assertCreated();
        $this->checkout($client, $address, [['product_id' => $big->id, 'quantity' => 120]])->assertCreated();   // plus de 100 : commande en gros

        $this->assertEqualsWithDelta(2.0, (float) OrderItem::where('product_id', $small->id)->value('unit_price'), 0.001);
        $this->assertEqualsWithDelta(1.5, (float) OrderItem::where('product_id', $big->id)->value('unit_price'), 0.001);

        $this->getJson("/api/products/{$big->id}")
            ->assertJsonPath('bulk.price', 1.5)
            ->assertJsonPath('bulk.minQty', 20);
    }

    public function test_le_prix_de_gros_doit_etre_inferieur_au_prix_normal(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 10, Currency::Usd, 10);

        $this->signIn($vendor)
            ->putJson("/api/vendor/products/{$product->id}", ['bulk_price' => 12, 'bulk_min_qty' => 10])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('bulk_price');
    }

    public function test_un_vendeur_se_declare_producteur_et_le_filtre_le_trouve(): void
    {
        $farmer = $this->makeVendor();
        $shop = $this->makeVendor();
        $tomato = $this->makeProduct($farmer, 5, Currency::Usd, 10);
        $phone = $this->makeProduct($shop, 50, Currency::Usd, 10);

        $this->signIn($farmer)->putJson('/api/vendor/profile', [
            'business_name' => 'Ferme Test', 'street' => 'Route de Kinkole', 'city' => 'Kinshasa',
            'latitude' => -4.33, 'longitude' => 15.5,
            'is_producer' => true, 'production_place' => 'Kinkole, Nsele',
        ])->assertOk()->assertJsonPath('isProducer', true)->assertJsonPath('productionPlace', 'Kinkole, Nsele');

        $this->getJson("/api/products/{$tomato->id}")
            ->assertJsonPath('vendor.isProducer', true)
            ->assertJsonPath('vendor.productionPlace', 'Kinkole, Nsele');

        $ids = collect($this->getJson('/api/products?producer=1')->assertOk()->json('data'))->pluck('id');
        $this->assertTrue($ids->contains($tomato->id));
        $this->assertFalse($ids->contains($phone->id));
    }
}
