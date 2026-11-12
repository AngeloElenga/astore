<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Payout;
use App\Services\LedgerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class DeliveryMoneyTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function cents(string|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    protected function setUp(): void
    {
        parent::setUp();

        config(['marketplace.payout.hold_hours' => 0]);
    }


    public function test_parcours_complet_avec_repartition_exacte_de_l_argent(): void
    {
        [$order, $vendor] = $this->readyOrder();
        $driver = $this->makeDriver();

        $deliveryId = $this->claimAndPickup($driver, $order);
        $this->confirmDelivery($deliveryId, $order);

        $order  = $order->fresh();
        $ledger = app(LedgerService::class);

        $this->assertSame(OrderStatus::Livree, $order->status);
        $this->assertNotNull($order->settled_at);

        $vendorCents   = $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true);
        $driverCents   = $ledger->balance(LedgerAccount::Driver, $driver->id, Currency::Usd, availableOnly: true);
        $platformCents = $ledger->total(LedgerAccount::Platform, Currency::Usd);

        $this->assertSame(3325, $vendorCents);      // 35 USD moins 5 %
                                      
        $cut = $this->cents($order->delivery_commission_amount);
        $this->assertSame($this->cents($order->delivery_fee) - $cut, $driverCents);   // livraison moins la part de la plateforme
        $this->assertSame(245 + $cut, $platformCents);   
                                      // commission + frais client + part sur la livraison                   // 1,75 de commission + 0,70 de frais client
        $this->assertSame($this->cents($order->charge_amount), $vendorCents + $driverCents + $platformCents);
        $this->assertSame(0, $ledger->balance(LedgerAccount::Escrow, null, Currency::Usd));   // le séquestre est vide
    }

    public function test_deux_livreurs_ne_prennent_pas_la_meme_commande(): void
    {
        [$order] = $this->readyOrder();
        $first  = $this->makeDriver();
        $second = $this->makeDriver();

        $this->signIn($first)->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated();
        $this->signIn($second)->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);
    }

    public function test_les_codes_de_remise_et_de_livraison_sont_obligatoires(): void
    {
        [$order] = $this->readyOrder();
        $driver  = $this->makeDriver();

        $this->signIn($driver);
        $deliveryId = $this->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated()->json('id');

        $this->postJson("/api/driver/deliveries/{$deliveryId}/pickup", ['code' => $this->wrongCode($order->pickup_code)])
            ->assertStatus(422);
        $this->postJson("/api/driver/deliveries/{$deliveryId}/pickup", ['code' => $order->pickup_code])->assertOk();

        $this->postJson("/api/driver/deliveries/{$deliveryId}/confirm", ['code' => $this->wrongCode($order->delivery_code)])
            ->assertStatus(422);
        $this->assertSame(OrderStatus::EnLivraison, $order->fresh()->status);

        $this->postJson("/api/driver/deliveries/{$deliveryId}/confirm", ['code' => $order->delivery_code])->assertOk();
        $this->assertSame(OrderStatus::Livree, $order->fresh()->status);
    }

    public function test_chaque_code_n_est_visible_que_par_la_bonne_personne(): void
    {
        [$order, $vendor, $client] = $this->readyOrder();
        $driver = $this->makeDriver();

        $this->signIn($client)->getJson("/api/orders/{$order->id}")
            ->assertOk()
            ->assertJsonPath('deliveryCode', $order->delivery_code)
            ->assertJsonMissingPath('pickupCode');

        $this->signIn($vendor)->getJson("/api/vendor/orders/{$order->id}")
            ->assertOk()
            ->assertJsonPath('pickupCode', $order->pickup_code)
            ->assertJsonMissingPath('deliveryCode');

        $this->signIn($driver);
        $deliveryId = $this->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated()->json('id');

        $this->getJson("/api/driver/deliveries/{$deliveryId}")
            ->assertOk()
            ->assertJsonMissingPath('order.pickupCode')
            ->assertJsonMissingPath('order.deliveryCode');
    }

    public function test_un_livreur_ne_peut_pas_agir_sur_la_livraison_d_un_autre(): void
    {
        [$order] = $this->readyOrder();
        $first  = $this->makeDriver();
        $second = $this->makeDriver();

        $deliveryId = $this->signIn($first)->postJson("/api/driver/orders/{$order->id}/claim")->assertCreated()->json('id');

        $this->signIn($second)
            ->postJson("/api/driver/deliveries/{$deliveryId}/pickup", ['code' => $order->pickup_code])
            ->assertForbidden();
    }

    public function test_le_client_est_rembourse_quand_le_vendeur_annule_une_commande_payee(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor, 35, Currency::Usd, 10);
        [$client, $address] = $this->makeClient();

        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertCreated()->json('id');
        $this->payCheckout($checkoutId);
        $order = Order::firstOrFail();

        $this->signIn($vendor)
            ->postJson("/api/vendor/orders/{$order->id}/cancel", ['reason' => 'Rupture de stock'])
            ->assertOk();

        $payout = Payout::firstOrFail();
        $this->assertSame('refund', $payout->type->value);
        $this->assertSame($client->id, $payout->user_id);
        $this->assertSame($this->cents($order->charge_amount), $this->cents($payout->amount));
        $this->assertSame(OrderPaymentStatus::Refunded, $order->fresh()->payment_status);
        $this->assertSame(0, app(LedgerService::class)->balance(LedgerAccount::Escrow, null, Currency::Usd));
        $this->assertSame(10, $product->fresh()->stock);

        $this->artisan('payouts:process')->assertSuccessful();
        $this->assertSame('succeeded', $payout->fresh()->status->value);
    }

    public function test_especes_dette_du_livreur_puis_versement_au_vendeur(): void
    {
        [$order, $vendor] = $this->readyOrder(['payment_method' => 'cash']);
        $driver = $this->makeDriver();

        $this->confirmDelivery($this->claimAndPickup($driver, $order), $order);

        $order  = $order->fresh();
        $ledger = app(LedgerService::class);
        $owed = $this->cents($order->charge_amount)
            - ($this->cents($order->delivery_fee) - $this->cents($order->delivery_commission_amount));

        $this->assertSame($owed, $ledger->balance(LedgerAccount::DriverCash, $driver->id, Currency::Usd));
        $this->assertSame(0, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));
        $this->assertSame(3325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));   // en attente

        // Le vendeur ne peut rien retirer tant que le livreur n'a pas reversé
        $this->signIn($vendor)->postJson('/api/vendor/payouts', [
            'currency' => 'USD', 'amount' => 10, 'operator' => 'mpesa', 'phone' => '243821234567',
        ])->assertStatus(422);

        // L'admin enregistre le versement du livreur
        $admin = $this->makeAdmin();
        $this->signIn($admin)
            ->postJson("/api/admin/drivers/{$driver->id}/cash-remittances", ['currency' => 'USD', 'amount' => $owed / 100])
            ->assertOk();

        $this->assertSame(0, $ledger->balance(LedgerAccount::DriverCash, $driver->id, Currency::Usd));
        $this->assertSame(3325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));
    }

    public function test_un_livreur_trop_charge_en_especes_ne_peut_plus_en_prendre(): void
    {
        [$order] = $this->readyOrder(['payment_method' => 'cash']);
        $driver  = $this->makeDriver();

        app(LedgerService::class)->add(LedgerAccount::DriverCash, $driver->id, Currency::Usd, 9900, 'cash_owed');   // 99 USD déjà détenus

        $this->signIn($driver)->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);
    }

    public function test_une_grosse_commande_est_reservee_aux_livreurs_confirmes(): void
    {
        [$order] = $this->readyOrder(price: 120);
        $newDriver = $this->makeDriver();

        $this->signIn($newDriver)->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);
    }

    public function test_retrait_du_vendeur_et_retrait_echoue_restitue_le_solde(): void
    {
        [$order, $vendor] = $this->readyOrder();
        $driver = $this->makeDriver();
        $this->confirmDelivery($this->claimAndPickup($driver, $order), $order);

        $ledger = app(LedgerService::class);
        $this->signIn($vendor);

        $request = fn (float $amount, string $phone = '243821234567') => $this->postJson('/api/vendor/payouts', [
            'currency' => 'USD', 'amount' => $amount, 'operator' => 'mpesa', 'phone' => $phone,
        ]);

        $request(1)->assertStatus(422);       // sous le minimum de 5 USD
        $request(1000)->assertStatus(422);    // plus que le solde

        $request(10)->assertCreated();
        $this->assertSame(2325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));

        $this->artisan('payouts:process')->assertSuccessful();
        $this->assertSame('succeeded', Payout::first()->status->value);

        // Un numéro refusé par l'opérateur : le montant revient dans le portefeuille
        $request(10, '243810000000')->assertCreated();
        $this->assertSame(1325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));

        $this->artisan('payouts:process')->assertSuccessful();
        $this->assertSame(2325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));
    }
}