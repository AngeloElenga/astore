<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\PriceOffer;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PriceOfferTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_negociation_complete_puis_commande_au_prix_convenu(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35);
        $product->update(['negotiable' => true]);
        [$client, $address] = $this->makeClient();

        $id = $this->signIn($client)->postJson("/api/products/{$product->id}/offers", ['quantity' => 2, 'price' => 20, 'note' => 'Je prends 2'])
            ->assertCreated()->assertJsonPath('status', 'pending')->json('id');
        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'offer.new')->exists());

        // Une 2e offre sur le même produit est refusée
        $this->postJson("/api/products/{$product->id}/offers", ['quantity' => 1, 'price' => 21])->assertStatus(422);

        $this->signIn($vendor)->postJson("/api/vendor/offers/{$id}/respond", ['action' => 'counter', 'price' => 30])->assertOk()->assertJsonPath('status', 'countered');
        $this->signIn($client)->postJson("/api/offers/{$id}/respond", ['action' => 'counter', 'price' => 25])->assertOk()->assertJsonPath('status', 'pending');
        $this->signIn($vendor)->postJson("/api/vendor/offers/{$id}/respond", ['action' => 'accept'])->assertOk()
            ->assertJsonPath('status', 'accepted')->assertJsonPath('agreedPrice', 25);

        // Commande au prix convenu, dans la quantité convenue
        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 3, 'offer_id' => $id]])->assertStatus(422);
        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 2, 'offer_id' => $id]])->assertCreated()->json('id');

        $item = Order::where('checkout_id', $checkoutId)->firstOrFail()->items()->first();
        $this->assertEquals(25.0, (float) $item->unit_price);
        $this->assertSame($id, $item->price_offer_id);
        $this->assertTrue(PriceOffer::find($id)->isUsed());

        // Déjà utilisée : plus valable
        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1, 'offer_id' => $id]])->assertStatus(422);
    }

    public function test_garde_fous_et_acceptation_automatique(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 40);
        [$client, $address] = $this->makeClient();
        [$other, $otherAddress] = $this->makeClient();

        // Pas négociable
        $this->signIn($client)->postJson("/api/products/{$product->id}/offers", ['quantity' => 1, 'price' => 30])->assertStatus(422);

        $product->update(['negotiable' => true, 'auto_accept_price' => 32]);
        // Trop bas (moins de 50 %) puis au-dessus du prix affiché
        $this->postJson("/api/products/{$product->id}/offers", ['quantity' => 1, 'price' => 15])->assertStatus(422);
        $this->postJson("/api/products/{$product->id}/offers", ['quantity' => 1, 'price' => 40])->assertStatus(422);

        // Au-dessus du prix plancher : accepté tout de suite
        $id = $this->postJson("/api/products/{$product->id}/offers", ['quantity' => 1, 'price' => 33])->assertCreated()
            ->assertJsonPath('status', 'accepted')->json('id');

        // Le client ne voit pas le prix plancher
        $this->getJson("/api/products/{$product->id}")->assertOk()->assertJsonMissingPath('autoAcceptPrice');

        // Un autre client ne peut pas utiliser cette offre
        $this->checkout($other, $otherAddress, [['product_id' => $product->id, 'quantity' => 1, 'offer_id' => $id]])->assertStatus(422);

        // Prix accepté non commandé à temps : expiré
        $this->travel(49)->hours();
        $this->artisan('offers:expire')->assertSuccessful();
        $this->assertSame('expired', PriceOffer::find($id)->status);
    }
}
