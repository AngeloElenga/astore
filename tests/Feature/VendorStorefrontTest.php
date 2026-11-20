<?php

namespace Tests\Feature;

use App\Enums\Currency;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class VendorStorefrontTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_vendeur_remplit_sa_vitrine_et_le_client_la_voit(): void
    {
        Storage::fake('public');
        $vendor = $this->makeVendor();

        $this->signIn($vendor)->putJson('/api/vendor/profile', [
            'business_name' => 'Chez Maman', 'street' => 'Av. 1', 'city' => 'Kinshasa', 'latitude' => -4.32, 'longitude' => 15.31,
            'slogan' => 'Les vivres frais du marché', 'whatsapp' => '+243 81 234 5678',
            'opening_hours' => ['1' => ['open' => '08:00', 'close' => '18:00'], '7' => null],
            'socials' => ['facebook' => 'https://facebook.com/chezmaman'],
        ])->assertOk()->assertJsonPath('whatsapp', '243812345678');

        $this->post('/api/vendor/profile/banners', ['banners' => [UploadedFile::fake()->image('a.jpg', 1600, 600)]], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonCount(1, 'banners');

        $this->getJson("/api/vendors/{$vendor->id}")
            ->assertOk()
            ->assertJsonPath('slogan', 'Les vivres frais du marché')
            ->assertJsonPath('openingHours.1.open', '08:00')
            ->assertJsonCount(1, 'banners');
    }

    public function test_un_produit_a_variantes_annonce_sa_fourchette_de_prix(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 10, Currency::Usd, 5);
        $product->variants()->create(['options' => ['contenance' => '1 L'], 'stock' => 3]);
        $cheap = $product->variants()->create(['options' => ['contenance' => '33 cl'], 'stock' => 2, 'price' => 4]);

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('priceFrom', 4)
            ->assertJsonPath('priceTo', 10)
            ->assertJsonPath('defaultVariantId', $cheap->id);
    }
}
