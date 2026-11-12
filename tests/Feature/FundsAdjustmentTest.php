<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\Payout;
use App\Services\LedgerService;
use App\Services\PlatformSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class FundsAdjustmentTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function cents(string|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    /** @return array{0: \App\Models\Order, 1: \App\Models\User, 2: \App\Models\User} */
    private function deliver(): array
    {
        [$order, $vendor] = $this->readyOrder();
        $driver = $this->makeDriver();
        $this->confirmDelivery($this->claimAndPickup($driver, $order), $order);

        return [$order->fresh(), $vendor, $driver];
    }

    public function test_la_plateforme_retient_un_pourcentage_des_frais_de_livraison(): void
    {
        [$order, , $driver] = $this->deliver();
        $ledger = app(LedgerService::class);

        $delivery = $this->cents($order->delivery_fee);
        $cut      = $this->cents($order->delivery_commission_amount);

        $this->assertSame((int) round($delivery * 0.05), $cut);   // 5 % par défaut
        $this->assertGreaterThan(0, $cut);
        $this->assertSame($delivery - $cut, $ledger->balance(LedgerAccount::Driver, $driver->id, Currency::Usd, availableOnly: true));
        $this->assertSame(245 + $cut, $ledger->total(LedgerAccount::Platform, Currency::Usd));
    }

    public function test_l_argent_n_est_retirable_qu_apres_le_delai(): void
    {
        // Active un délai de blocage de 6 heures uniquement pour ce test
        config(['astore.payout.hold_hours' => 6]);
        
        [, $vendor] = $this->deliver();
        $ledger = app(LedgerService::class);

        $this->assertSame(0, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));
        $this->assertSame(3325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));   // en attente

        $this->signIn($vendor);
        $withdraw = fn () => $this->postJson('/api/vendor/payouts', [
            'currency' => 'USD', 'amount' => 10, 'operator' => 'mpesa', 'phone' => '243821234567',
        ]);

        $withdraw()->assertStatus(422);

        $this->travel(7)->hours();

        $this->assertSame(3325, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd, availableOnly: true));
        $withdraw()->assertCreated();
    }

    public function test_remboursement_apres_livraison_reparti_entre_vendeur_livreur_et_plateforme(): void
    {
        [$order, $vendor, $driver] = $this->deliver();
        $admin  = $this->makeAdmin();
        $ledger = app(LedgerService::class);

        $driverBefore   = $ledger->balance(LedgerAccount::Driver, $driver->id, Currency::Usd);
        $platformBefore = $ledger->total(LedgerAccount::Platform, Currency::Usd);

        $this->signIn($admin)->postJson("/api/admin/orders/{$order->id}/refund-after-delivery", [
            'vendor_amount' => 5, 'driver_amount' => 2, 'platform_amount' => 3, 'reason' => 'Produit abîmé',
        ])->assertCreated();

        $this->assertSame(3325 - 500, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
        $this->assertSame($driverBefore - 200, $ledger->balance(LedgerAccount::Driver, $driver->id, Currency::Usd));
        $this->assertSame($platformBefore - 300, $ledger->total(LedgerAccount::Platform, Currency::Usd));

        $payout = Payout::firstOrFail();
        $this->assertSame('refund', $payout->type->value);
        $this->assertSame(1000, $this->cents($payout->amount));
        $this->assertSame('10.00', $order->fresh()->refunded_amount);

        $this->artisan('payouts:process')->assertSuccessful();
        $this->assertSame('succeeded', $payout->fresh()->status->value);

        $this->assertDatabaseHas('adjustments', ['type' => 'refund', 'order_id' => $order->id, 'reason' => 'Produit abîmé']);
    }

    public function test_un_remboursement_trop_eleve_ou_mal_reparti_est_refuse(): void
    {
        [$order] = $this->deliver();
        $this->signIn($this->makeAdmin());

        $refund = fn (array $parts) => $this->postJson(
            "/api/admin/orders/{$order->id}/refund-after-delivery",
            $parts + ['reason' => 'Test de remboursement']
        );

        $refund(['vendor_amount' => 1000, 'driver_amount' => 0, 'platform_amount' => 0])->assertStatus(422);   // plus que le payé
        $refund(['vendor_amount' => 40, 'driver_amount' => 0, 'platform_amount' => 0])->assertStatus(422);     // le vendeur a reçu 33,25 au plus
        $refund(['vendor_amount' => 0, 'driver_amount' => 0, 'platform_amount' => 0])->assertStatus(422);      // zéro

        $this->assertSame(0, Payout::count());
    }

    public function test_remboursement_d_une_commande_payee_en_especes(): void
    {
        [$order] = $this->readyOrder(['payment_method' => 'cash']);
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $this->signIn($this->makeAdmin());
        $url  = "/api/admin/orders/{$order->id}/refund-after-delivery";
        $base = ['vendor_amount' => 5, 'driver_amount' => 0, 'platform_amount' => 0, 'reason' => 'Produit abîmé'];

        $this->postJson($url, array_merge($base, ['driver_amount' => 2]))->assertStatus(422);   // le livreur : caution
        $this->postJson($url, $base)->assertStatus(422);                                         // aucun numéro connu
        $this->postJson($url, $base + ['operator' => 'mpesa', 'phone' => '+243 82 123 4567'])->assertCreated();
    }

    public function test_un_ajustement_de_portefeuille_est_trace_et_un_solde_negatif_bloque_les_retraits(): void
    {
        [, $vendor] = $this->deliver();
        [$client] = $this->makeClient();
        $admin  = $this->makeAdmin();
        $ledger = app(LedgerService::class);

        $this->signIn($admin);
        $adjust = fn ($user, float $amount) => $this->postJson('/api/admin/adjustments', [
            'user_id' => $user->id, 'currency' => 'USD', 'amount' => $amount, 'reason' => 'Correction de commission',
        ]);

        $platformBefore = $ledger->total(LedgerAccount::Platform, Currency::Usd);

        $adjust($vendor, 10)->assertCreated();
        $this->assertSame(3325 + 1000, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));
        $this->assertSame($platformBefore - 1000, $ledger->total(LedgerAccount::Platform, Currency::Usd));   // contrepartie

        $adjust($vendor, -100)->assertCreated();   // plus que le solde : le vendeur est en négatif
        $this->assertSame(3325 + 1000 - 10000, $ledger->balance(LedgerAccount::Vendor, $vendor->id, Currency::Usd));

        $adjust($client, 10)->assertStatus(422);   // un client n'a pas de portefeuille

        $this->signIn($vendor)->postJson('/api/vendor/payouts', [
            'currency' => 'USD', 'amount' => 10, 'operator' => 'mpesa', 'phone' => '243821234567',
        ])->assertStatus(422);

        $this->assertDatabaseCount('adjustments', 2);
    }

    public function test_seul_l_admin_peut_ajuster_ou_rembourser(): void
    {
        [$order, $vendor] = $this->deliver();

        $this->signIn($vendor)->postJson("/api/admin/orders/{$order->id}/refund-after-delivery", [
            'vendor_amount' => 1, 'driver_amount' => 0, 'platform_amount' => 0, 'reason' => 'Tentative',
        ])->assertForbidden();

        $this->postJson('/api/admin/adjustments', [
            'user_id' => $vendor->id, 'currency' => 'USD', 'amount' => 100, 'reason' => 'Tentative',
        ])->assertForbidden();
    }
}