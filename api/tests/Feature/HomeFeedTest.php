<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\UserEvent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class HomeFeedTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function inCategory(string $name, $vendor)
    {
        $category = Category::create(['name' => $name, 'slug' => Str::slug($name)]);
        $product = $this->makeProduct($vendor);
        $product->update(['category_id' => $category->id]);

        return [$category, $product];
    }

    public function test_un_visiteur_voit_les_populaires(): void
    {
        $product = $this->makeProduct($this->makeVendor());

        $this->getJson('/api/home')
            ->assertOk()
            ->assertJsonPath('popular.0.id', $product->id)
            ->assertJsonPath('forYou', [])
            ->assertJsonPath('needsPreferences', false);
    }

    public function test_les_produits_regardes_orientent_pour_vous_et_recemment_vus(): void
    {
        $vendor = $this->makeVendor();
        [, $food] = $this->inCategory('Alimentation', $vendor);
        [, $phone] = $this->inCategory('Électronique', $vendor);
        [$client] = $this->makeClient();

        $this->signIn($client);
        $this->getJson("/api/products/{$phone->id}")->assertOk();
        $this->getJson("/api/products/{$phone->id}")->assertOk();   // pas compté deux fois

        $this->assertSame(1, UserEvent::where('type', 'view')->count());

        $home = $this->getJson('/api/home')->assertOk()->assertJsonPath('needsPreferences', true);

        $forYou = collect($home->json('forYou'))->pluck('id');
        $this->assertTrue($forYou->contains($phone->id));
        $this->assertFalse($forYou->contains($food->id));
        $this->assertSame($phone->id, $home->json('recentlyViewed.0.id'));
    }

    public function test_les_categories_preferees_vont_de_3_a_8(): void
    {
        $vendor = $this->makeVendor();
        $ids = collect(['A', 'B', 'C'])->map(fn ($n) => $this->inCategory("Catégorie {$n}", $vendor)[0]->id)->all();
        [$client] = $this->makeClient();

        $this->signIn($client);
        $this->putJson('/api/me/preferences/categories', ['category_ids' => array_slice($ids, 0, 2)])->assertStatus(422);
        $this->putJson('/api/me/preferences/categories', ['category_ids' => $ids])->assertOk();

        $this->getJson('/api/home')->assertJsonPath('needsPreferences', false)->assertJsonCount(3, 'forYou');
    }

    public function test_pres_de_chez_vous(): void
    {
        $product = $this->makeProduct($this->makeVendor());

        $this->getJson('/api/home?lat=-4.32&lng=15.31')->assertOk()->assertJsonPath('nearYou.0.id', $product->id);
        $this->getJson('/api/home?lat=-11.66&lng=27.48')->assertOk()->assertJsonCount(0, 'nearYou');   // Lubumbashi
    }

    public function test_recherche_ajout_au_panier_et_effacement_de_l_historique(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        [$client] = $this->makeClient();

        $this->signIn($client);
        $this->getJson('/api/products?search=riz')->assertOk();
        $this->postJson('/api/events', ['type' => 'cart_add', 'product_id' => $product->id])->assertNoContent();
        $this->postJson('/api/events', ['type' => 'achat_imaginaire', 'product_id' => $product->id])->assertStatus(422);

        $this->assertTrue(UserEvent::where('type', 'search')->where('query', 'riz')->exists());
        $this->assertTrue(UserEvent::where('type', 'cart_add')->exists());

        $this->deleteJson('/api/me/history')->assertNoContent();
        $this->assertSame(0, UserEvent::count());
    }

    public function test_le_nettoyage_efface_l_historique_ancien(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        [$client] = $this->makeClient();

        UserEvent::create(['user_id' => $client->id, 'type' => 'view', 'product_id' => $product->id]);
        UserEvent::query()->update(['created_at' => now()->subDays(200)]);

        $this->artisan('astore:prune')->assertSuccessful();

        $this->assertSame(0, UserEvent::count());
    }
}
