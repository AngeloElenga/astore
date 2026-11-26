<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Order;
use App\Models\UserNotification;
use App\Models\VendorStaff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class VendorStaffTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function enable(): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['features' => ['vendor_staff' => true]])->assertOk();
    }

    public function test_ferme_tant_que_l_interrupteur_est_eteint(): void
    {
        $this->signIn($this->makeVendor())->getJson('/api/vendor/staff')->assertNotFound();
    }

    public function test_le_vendeur_ajoute_un_preparateur_qui_ne_voit_que_les_commandes(): void
    {
        $this->enable();
        [$order, $vendor] = $this->readyOrder();
        [$employee] = $this->makeClient();

        $this->signIn($vendor)->postJson('/api/vendor/staff', ['login' => $employee->email, 'role' => 'preparer'])
            ->assertCreated()->assertJsonPath('roleLabel', 'Préparateur');

        // (dans les tests, on se reconnecte avant chaque requête : en vrai, chaque requête repart de zéro)
        $as = fn () => $this->signIn($employee->fresh());

        // L'employé voit les commandes de la boutique…
        $as()->getJson('/api/vendor/orders')->assertOk();
        $as()->getJson("/api/vendor/orders/{$order->id}")->assertOk();
        $as()->getJson('/api/me')->assertJsonPath('staffOf.role', 'preparer');

        // … mais jamais l'argent, les produits ni les employés
        $as()->getJson('/api/vendor/wallet')->assertForbidden()->assertJsonPath('code', 'staff_forbidden');
        $as()->getJson('/api/vendor/products')->assertForbidden();
        $as()->getJson('/api/vendor/staff')->assertForbidden();
    }

    public function test_l_action_d_un_employe_est_tracee_a_son_nom(): void
    {
        $this->enable();
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();
        [$employee] = $this->makeClient();
        VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $employee->id, 'role' => 'manager']);

        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->json('id');
        $this->payCheckout($checkoutId);
        $order = Order::where('checkout_id', $checkoutId)->firstOrFail();

        // L'employé reçoit l'alerte de nouvelle commande
        $this->assertTrue(UserNotification::where('user_id', $employee->id)->where('type', 'order.new')->exists());

        $this->signIn($employee)->postJson("/api/vendor/orders/{$order->id}/accept")->assertOk();

        $log = AuditLog::where('label', 'Commande acceptée')->firstOrFail();
        $this->assertSame($employee->id, $log->user_id);
        $this->assertSame($vendor->id, $log->vendor_id);
        $this->assertSame($employee->id, $order->statusHistory()->get()->last()->user_id);

        $this->signIn($vendor)->getJson('/api/vendor/staff/activity')->assertOk()->assertJsonPath('data.0.user.id', $employee->id);
    }

    public function test_un_employe_desactive_perd_l_acces(): void
    {
        $this->enable();
        $vendor = $this->makeVendor();
        [$employee] = $this->makeClient();
        $staff = VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $employee->id, 'role' => 'manager']);

        $this->signIn($vendor)->patchJson("/api/vendor/staff/{$staff->id}", ['is_active' => false])->assertOk();
        $this->signIn($employee)->getJson('/api/vendor/orders')->assertForbidden();
    }
}
