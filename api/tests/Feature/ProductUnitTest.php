<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\ProductUnit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ProductUnitTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_un_produit_est_une_piece_par_defaut(): void
    {
        $product = $this->makeProduct($this->makeVendor(), 3, Currency::Usd, 10);

        $this->assertSame(ProductUnit::Piece, $product->fresh()->unit);
    }

    public function test_le_vendeur_choisit_une_unite_de_vente(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 10);

        $this->signIn($vendor)
            ->putJson("/api/vendor/products/{$product->id}", ['unit' => 'crate'])
            ->assertOk();

        $this->assertSame(ProductUnit::Crate, $product->fresh()->unit);
    }

    public function test_une_unite_inconnue_est_refusee(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor, 3, Currency::Usd, 10);

        $this->signIn($vendor)
            ->putJson("/api/vendor/products/{$product->id}", ['unit' => 'tonne'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('unit');

        $this->assertSame(ProductUnit::Piece, $product->fresh()->unit);
    }

    public function test_l_api_renvoie_l_unite_et_son_libelle(): void
    {
        $product = $this->makeProduct($this->makeVendor(), 3, Currency::Usd, 10);
        $product->update(['unit' => ProductUnit::Bunch]);

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('unit', 'bunch')
            ->assertJsonPath('unitLabel', 'botte');
    }
}
