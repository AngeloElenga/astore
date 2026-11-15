<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class CatalogAdminTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_l_admin_gere_les_categories(): void
    {
        $admin = $this->makeAdmin();
        $this->signIn($admin);

        $id = $this->postJson('/api/admin/categories', ['name' => 'Électronique'])
            ->assertCreated()
            ->assertJsonPath('slug', 'electronique')
            ->json('id');

        $this->postJson('/api/admin/categories', ['name' => 'Électronique'])->assertStatus(422);   // doublon
        $this->patchJson("/api/admin/categories/{$id}", ['position' => 3])->assertOk()->assertJsonPath('position', 3);
        $this->deleteJson("/api/admin/categories/{$id}")->assertNoContent();                          // vide : supprimable
    }

    public function test_une_categorie_avec_produits_ne_se_supprime_pas_mais_se_desactive(): void
    {
        $admin   = $this->makeAdmin();
        $product = $this->makeProduct($this->makeVendor());

        $this->signIn($admin);
        $this->deleteJson("/api/admin/categories/{$product->category_id}")->assertStatus(409);
        $this->patchJson("/api/admin/categories/{$product->category_id}", ['is_active' => false])->assertOk();

        $this->getJson('/api/categories')->assertOk()->assertJsonCount(0);
        $this->getJson('/api/products')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/products/{$product->id}")->assertNotFound();
    }

    public function test_seul_l_admin_gere_les_categories(): void
    {
        [$client] = $this->makeClient();

        $this->signIn($client)->postJson('/api/admin/categories', ['name' => 'Test'])->assertForbidden();
    }

    public function test_un_produit_bloque_disparait_et_le_vendeur_voit_le_motif(): void
    {
        $admin   = $this->makeAdmin();
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $this->signIn($admin)->postJson("/api/admin/products/{$product->id}/block", ['reason' => 'Contrefaçon signalée'])
            ->assertOk();

        $this->getJson('/api/products')->assertJsonCount(0, 'data');
        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertStatus(422);

        $this->signIn($vendor)->getJson("/api/vendor/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('blocked', true)
            ->assertJsonPath('blockedReason', 'Contrefaçon signalée');

        // Le vendeur ne peut pas se débloquer en réactivant le produit
        $this->putJson("/api/vendor/products/{$product->id}", ['is_active' => true])->assertOk();
        $this->getJson('/api/products')->assertJsonCount(0, 'data');

        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'product.blocked')->exists());

        $this->signIn($admin)->postJson("/api/admin/products/{$product->id}/unblock")->assertOk();
        $this->getJson('/api/products')->assertJsonCount(1, 'data');
    }

    public function test_les_images_sont_reduites_et_ont_une_miniature(): void
    {
        Storage::fake('public');
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);

        $this->signIn($vendor)->post(
            "/api/vendor/products/{$product->id}/images",
            ['images' => [UploadedFile::fake()->image('photo.jpg', 3000, 2000)]],
            ['Accept' => 'application/json'],
        )->assertCreated();

        $image = $product->images()->firstOrFail();

        [$width, $height] = getimagesize(Storage::disk('public')->path($image->path));
        [$thumbWidth]     = getimagesize(Storage::disk('public')->path($image->thumb_path));

        $this->assertSame(1200, $width);
        $this->assertSame(800, $height);   // les proportions sont gardées
        $this->assertLessThanOrEqual(400, $thumbWidth);
    }

    public function test_le_vendeur_exporte_ses_ventes(): void
    {
        [$order, $vendor] = $this->readyOrder();

        $response = $this->signIn($vendor)->get('/api/vendor/reports/sales?from=' . now()->subDay()->toDateString() . '&to=' . now()->toDateString());

        $response->assertOk();
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));
        $this->assertStringContainsString($order->order_number, $response->streamedContent());

        $this->getJson('/api/vendor/reports/sales?from=2026-01-10&to=2026-01-01')->assertStatus(422);
    }
}