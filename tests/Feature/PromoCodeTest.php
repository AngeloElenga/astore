<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\PaymentMethod;
use App\Models\PromoCode;
use App\Services\CheckoutService;
use App\Services\LedgerService;
use App\Services\SettlementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PromoCodeTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    protected function setUp(): void
    {
        parent::setUp();
        config(['astore.features.promo_codes' => true]);
    }

    private function basket(): array
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 100, Currency::Usd, 10);
        [$client] = $this->makeClient();
        $address = $client->addresses()->create([
            'label'     => 'Domicile',
            'street'    => 'Avenue de test 1',
            'city'      => 'Kinshasa',
            'country'   => 'RDC',
            'latitude'  => -4.33,
            'longitude' => 15.31,
        ]);

        return [$vendor, $product, $client, $address];
    }

    private function place($client, $address, $product, ?string $code)
    {
        return app(CheckoutService::class)->place($client, $address, [['product_id' => $product->id, 'quantity' => 1]], PaymentMethod::MobileMoney, Currency::Usd, null, $code);
    }

    public function test_un_code_boutique_est_paye_par_la_boutique(): void
    {
        [$vendor, $product, $client, $address] = $this->basket();
        PromoCode::create(['code' => 'BIENVENUE10', 'vendor_id' => $vendor->id, 'type' => 'percent', 'value' => 10, 'currency' => 'USD', 'created_by' => $vendor->id]);

        $order = $this->place($client, $address, $product, 'bienvenue10')->orders->first();

        $this->assertEquals(10.0, (float) $order->discount_amount);
        $this->assertSame('vendor', $order->discount_funded_by);
        $this->assertEquals(4.5, (float) $order->commission_amount);   // 5 % de 90 $, pas de 100 $

        // Le même client ne peut pas le réutiliser
        $this->expectException(ValidationException::class);
        $this->place($client, $address, $product, 'BIENVENUE10');
    }

    public function test_un_code_astore_est_paye_par_la_plateforme(): void
    {
        [$vendor, $product, $client, $address] = $this->basket();
        $admin = $this->makeAdmin();
        PromoCode::create(['code' => 'LANCEMENT', 'type' => 'fixed', 'value' => 3, 'currency' => 'USD', 'created_by' => $admin->id]);

        $order = $this->place($client, $address, $product, 'LANCEMENT')->orders->first();
        $this->assertSame('platform', $order->discount_funded_by);
        $this->assertEquals(5.0, (float) $order->commission_amount);   // commission normale

        // Livraison simulée : on répartit l'argent
        $order->forceFill(['driver_id' => $this->makeDriver()->id, 'payment_status' => 'paid'])->save();
        app(SettlementService::class)->settle($order);

        $ledger = app(LedgerService::class);
        $this->assertEquals(9500, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));   // 100 $ - 5 % : intact
        $this->assertDatabaseHas('ledger_entries', ['order_id' => $order->id, 'kind' => 'promo_cost']);
    }

    public function test_les_codes_sont_refuses_quand_l_interrupteur_est_eteint(): void
    {
        config(['astore.features.promo_codes' => false]);
        [$vendor, $product, $client, $address] = $this->basket();
        PromoCode::create(['code' => 'ETEINT', 'vendor_id' => $vendor->id, 'type' => 'percent', 'value' => 10, 'currency' => 'USD', 'created_by' => $vendor->id]);

        $this->expectException(ValidationException::class);
        $this->place($client, $address, $product, 'ETEINT');
    }
}