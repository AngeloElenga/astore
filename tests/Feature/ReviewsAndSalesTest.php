<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ReviewsAndSalesTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    /** @return array{0: Order, 1: User, 2: User, 3: Product} */
    private function reviewed(): array
    {
        [$order, $vendor, $client, $product] = $this->readyOrder();
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $this->signIn($client)->postJson("/api/orders/{$order->id}/ratings", [
            'products' => [['product_id' => $product->id, 'score' => 2, 'comment' => 'Pas la bonne couleur']],
        ])->assertCreated();

        return [$order->fresh(), $vendor, $client, $product];
    }

    public function test_photos_d_avis_et_reponse_publique_de_la_boutique(): void
    {
        Storage::fake('public');
        [$order, $vendor, $client, $product] = $this->reviewed();

        // La boutique est prévenue du nouvel avis
        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'review.new')->exists());

        // Le client ajoute 2 photos, puis ne peut pas dépasser 3
        $this->signIn($client)->post("/api/orders/{$order->id}/products/{$product->id}/review-photos", [
            'photos' => [UploadedFile::fake()->image('a.jpg', 800, 600), UploadedFile::fake()->image('b.jpg', 800, 600)],
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonCount(2, 'photos');
        $this->post("/api/orders/{$order->id}/products/{$product->id}/review-photos", [
            'photos' => [UploadedFile::fake()->image('c.jpg'), UploadedFile::fake()->image('d.jpg')],
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // Une autre boutique ne peut pas répondre
        $review = ProductReview::firstOrFail();
        $this->signIn($this->makeVendor())->postJson("/api/vendor/reviews/{$review->id}/reply", ['reply' => 'Spam'])->assertNotFound();

        // La boutique voit l'avis sans réponse et répond
        $this->signIn($vendor)->getJson('/api/vendor/reviews?filter=unanswered')->assertOk()
            ->assertJsonPath('summary.unanswered', 1)->assertJsonPath('data.0.id', $review->id);
        $this->postJson("/api/vendor/reviews/{$review->id}/reply", ['reply' => 'Désolés ! Passez à la boutique, on vous l’échange.'])->assertOk();

        $this->getJson("/api/products/{$product->id}/reviews")->assertOk()
            ->assertJsonPath('data.0.reply.text', 'Désolés ! Passez à la boutique, on vous l’échange.')
            ->assertJsonCount(2, 'data.0.photos');
        $this->assertTrue(UserNotification::where('user_id', $client->id)->where('type', 'review.reply')->exists());
    }

    public function test_graphiques_de_ventes_et_bon_de_preparation(): void
    {
        [$order, $vendor] = $this->reviewed();

        $this->signIn($vendor)->getJson('/api/vendor/stats/sales?days=30&currency='.$order->currency->value)->assertOk()
            ->assertJsonPath('totals.orders', 1)
            ->assertJsonPath('topProducts.0.quantity', (int) $order->items()->sum('quantity'))
            ->assertJsonCount(30, 'series');

        $this->getJson('/api/vendor/stats/sales?days=365')->assertOk()->assertJsonPath('granularity', 'month');

        $this->get("/api/vendor/orders/{$order->id}/picking-slip")->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->signIn($this->makeVendor())->getJson("/api/vendor/orders/{$order->id}/picking-slip")->assertForbidden();
    }
}
