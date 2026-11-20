<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\PaymentMethod;
use App\Models\Category;
use App\Models\Product;
use App\Services\CheckoutService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ProductVariantTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function fashion(): Category
    {
        $admin    = $this->makeAdmin();
        $category = Category::create(['name' => 'Mode', 'slug' => 'mode', 'is_active' => true]);

        $this->signIn($admin)->postJson("/api/admin/categories/{$category->id}/attributes", [
            'name' => 'Taille', 'type' => 'select', 'options' => ['S', 'M', 'L'], 'is_variant' => true,
        ])->assertCreated()->assertJsonPath('key', 'taille');

        $this->postJson("/api/admin/categories/{$category->id}/attributes", [
            'name' => 'Matière', 'type' => 'text', 'is_required' => true,
        ])->assertCreated();

        return $category;
    }

    public function test_le_vendeur_cree_un_produit_avec_caracteristiques_et_variantes(): void
    {
        $category = $this->fashion();
        $vendor   = $this->makeVendor();

        $payload = [
            'category_id' => $category->id, 'name' => 'T-shirt', 'description' => 'Coton', 'price' => 10, 'currency' => 'USD', 'stock' => 0,
            'specs'    => ['matiere' => 'Coton', 'inconnu' => 'ignoré'],
            'variants' => [
                ['options' => ['taille' => 'M'], 'stock' => 4],
                ['options' => ['taille' => 'L'], 'stock' => 2, 'price' => 12],
            ],
        ];

        // Matière obligatoire
        $this->signIn($vendor)->postJson('/api/vendor/products', ['specs' => []] + $payload)->assertStatus(422)->assertJsonValidationErrors('specs.matiere');

        $id = $this->postJson('/api/vendor/products', $payload)->assertCreated()->json('id');

        $product = Product::findOrFail($id);
        $this->assertSame(6, $product->stock);                       // somme des variantes
        $this->assertSame(['matiere' => 'Coton'], $product->specs);  // clé inconnue retirée

        $this->getJson("/api/products/{$id}")
            ->assertOk()
            ->assertJsonPath('hasVariants', true)
            ->assertJsonCount(2, 'variants')
            ->assertJsonPath('specList.0.value', 'Coton');
    }

    public function test_le_client_commande_une_variante(): void
    {
        $category = $this->fashion();
        $vendor   = $this->makeVendor();
        $product  = $this->makeProduct($vendor, 10, Currency::Usd, 6);
        $product->update(['category_id' => $category->id]);
        $m = $product->variants()->create(['options' => ['taille' => 'M'], 'stock' => 4]);
        $l = $product->variants()->create(['options' => ['taille' => 'L'], 'stock' => 2, 'price' => 12]);

        [$client, $address] = $this->makeClient();
        $checkouts = app(CheckoutService::class);

        // Sans choisir la taille : refusé
        try {
            $checkouts->place($client, $address, [['product_id' => $product->id, 'quantity' => 1]], PaymentMethod::MobileMoney, Currency::Usd);
            $this->fail('La taille aurait dû être exigée.');
        } catch (ValidationException) {
        }

        $order = $checkouts->place($client, $address, [
            ['product_id' => $product->id, 'variant_id' => $m->id, 'quantity' => 2],
            ['product_id' => $product->id, 'variant_id' => $l->id, 'quantity' => 1],
        ], PaymentMethod::MobileMoney, Currency::Usd)->orders->first();

        $this->assertEquals(32.0, (float) $order->subtotal);   // 2 × 10 + 1 × 12
        $this->assertSame(2, $m->fresh()->stock);
        $this->assertSame(1, $l->fresh()->stock);
        $this->assertSame(3, $product->fresh()->stock);
        $this->assertDatabaseHas('order_items', ['variant_id' => $l->id, 'variant_label' => 'L']);
    }
}
