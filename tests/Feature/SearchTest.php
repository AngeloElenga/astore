<?php

namespace Tests\Feature;

use App\Enums\Currency;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class SearchTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_recherche_par_mots_et_filtres_de_prix(): void
    {
        $vendor = $this->makeVendor();
        $riz    = $this->makeProduct($vendor, 35);
        $huile  = $this->makeProduct($vendor, 25000, Currency::Cdf);
        $jus    = $this->makeProduct($vendor, 4);

        $riz->update(['name' => 'Sac de riz 25 kg']);
        $huile->update(['name' => 'Huile de palme']);
        $jus->update(['name' => 'Jus de mangue']);

        $this->getJson('/api/products?search=riz')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $riz->id);
        $this->getJson('/api/products?search=sac%20riz')->assertJsonCount(1, 'data');
        $this->getJson('/api/products?search=riz%20mangue')->assertJsonCount(0, 'data');   // tous les mots doivent correspondre

        $this->getJson('/api/products?currency=USD&min_price=10')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $riz->id);
        $this->getJson('/api/products?currency=usd&sort=price_asc')->assertJsonPath('data.0.id', $jus->id);

        // Avec un taux, dollars et francs se comparent : 25 000 FC ≈ 8,93 $ au taux de 2 800
        $this->setRate(2800);
        $this->getJson('/api/products?min_price=5&price_currency=USD')->assertJsonCount(2, 'data');
        $this->getJson('/api/products?max_price=30000&price_currency=CDF')->assertJsonCount(2, 'data');   // jus (≈ 11 200 FC) et huile
        $ids = collect($this->getJson('/api/products?sort=price_asc')->json('data'))->pluck('id')->all();
        $this->assertSame([$jus->id, $huile->id, $riz->id], $ids);
    }

    public function test_pres_de_moi_trie_par_distance_et_limite_le_rayon(): void
    {
        $near = $this->makeVendor();                // Gombe
        $far  = $this->makeVendor();
        $far->vendorProfile->forceFill(['latitude' => -4.45, 'longitude' => 15.25])->save();   // environ 15 km
        $this->assertEqualsWithDelta(-4.45, (float) $far->vendorProfile->fresh()->latitude, 0.0001);

        $nearProduct = $this->makeProduct($near);
        $this->makeProduct($far);

        $response = $this->getJson('/api/products?lat=-4.32&lng=15.31&sort=nearest')->assertOk();

        $this->assertSame($nearProduct->id, $response->json('data.0.id'));
        $this->assertLessThan(2, $response->json('data.0.distanceKm'));       // la boutique proche
        $this->assertGreaterThan(10, $response->json('data.1.distanceKm'));   // la boutique éloignée

        $this->getJson('/api/products?lat=-4.32&lng=15.31&radius_km=3')->assertJsonCount(1, 'data');
        $this->getJson('/api/products?sort=nearest')->assertStatus(422);   // position obligatoire
    }

    public function test_filtre_par_categorie_avec_numero_ou_slug(): void
    {
        $vendor   = $this->makeVendor();
        $category = \App\Models\Category::create(['name' => 'Boissons', 'slug' => 'boissons']);
        $drink    = $this->makeProduct($vendor);
        $drink->update(['category_id' => $category->id]);
        $this->makeProduct($vendor);   // autre catégorie

        $this->getJson("/api/products?category={$category->id}")->assertJsonCount(1, 'data');
        $this->getJson('/api/products?category=boissons')->assertJsonCount(1, 'data');
        $this->getJson('/api/categories/boissons')->assertOk()->assertJsonPath('id', $category->id);
    }
}

