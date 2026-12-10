<?php

namespace Tests\Feature;

use App\Models\PromoCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PromotionPopupTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_bons_plans_montrent_promos_et_codes_affiches(): void
    {
        $this->getJson('/api/promotions/featured')->assertNotFound();   // éteint par défaut
        config(['astore.features.promo_popup' => true]);

        $vendor = $this->makeVendor();
        $onSale = $this->makeProduct($vendor, 40);
        $onSale->update(['sale_price' => 30]);
        $this->makeProduct($vendor, 20);   // sans promo : absent

        $common = ['vendor_id' => $vendor->id, 'type' => 'percent', 'value' => 10, 'currency' => 'USD', 'created_by' => $vendor->id];
        PromoCode::create($common + ['code' => 'PUBLIC10', 'advertised' => true]);
        PromoCode::create($common + ['code' => 'PRIVE10']);

        $this->getJson('/api/promotions/featured')->assertOk()
            ->assertJsonCount(1, 'products')->assertJsonPath('products.0.id', $onSale->id)->assertJsonPath('products.0.percent', 25)
            ->assertJsonCount(1, 'codes')->assertJsonPath('codes.0.code', 'PUBLIC10')
            ->assertJsonPath('everyHours', 12);
    }
}
