<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Claim;
use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\VendorStaff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class SidebarCountsTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_le_vendeur_voit_ses_commandes_a_traiter_et_son_stock_faible(): void
    {
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor, stock: 3);            // sous le seuil par défaut (5)
        $selling = $this->makeProduct($vendor, stock: 50);
        $silenced = $this->makeProduct($vendor, stock: 0);
        $silenced->forceFill(['low_stock_alert' => 0])->save();   // 0 = pas d'alerte

        [$client, $address] = $this->makeClient();
        $checkoutId = $this->checkout($client, $address, [['product_id' => $selling->id, 'quantity' => 1]])->json('id');
        $this->payCheckout($checkoutId);

        $this->signIn($vendor)->getJson('/api/vendor/counts')
            ->assertOk()
            ->assertJsonPath('counts.orders', 1)
            ->assertJsonPath('counts.products', 1)
            ->assertJsonPath('counts.claims', 0);
    }

    public function test_une_commande_non_payee_n_est_pas_comptee(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();
        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();   // pas payée

        $this->signIn($vendor)->getJson('/api/vendor/counts')->assertOk()->assertJsonPath('counts.orders', 0);
    }

    public function test_un_employe_ne_recoit_que_les_compteurs_de_son_role(): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['features' => ['vendor_staff' => true]])->assertOk();
        $vendor = $this->makeVendor();
        [$employee] = $this->makeClient();
        VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $employee->id, 'role' => 'preparer']);

        $counts = $this->signIn($employee)->getJson('/api/vendor/counts')->assertOk()->json('counts');

        $this->assertArrayHasKey('orders', $counts);
        $this->assertArrayNotHasKey('products', $counts);   // le catalogue n'est pas de son ressort
        $this->assertArrayNotHasKey('claims', $counts);
    }

    public function test_l_admin_voit_ce_qui_attend_une_action(): void
    {
        $this->makeDriver(validated: false);
        [$order] = $this->readyOrder();                      // prête, sans livreur
        Claim::create([
            'order_id' => $order->id, 'client_id' => $order->client_id, 'vendor_id' => $order->vendor_id,
            'reason' => 'damaged', 'description' => 'Colis abîmé', 'status' => Claim::OPEN,
        ]);
        ContactMessage::create(['name' => 'Visiteur', 'email' => 'v@test.local', 'subject' => 'commande', 'message' => 'Bonjour']);

        $counts = $this->signIn($this->makeAdmin())->getJson('/api/admin/counts')->assertOk()->json('counts');

        $this->assertSame(1, $counts['validations']);
        $this->assertSame(1, $counts['orders']);
        $this->assertSame(1, $counts['claims']);
        $this->assertSame(1, $counts['messages']);
        $this->assertGreaterThanOrEqual(1, $counts['users']);
    }

    public function test_un_membre_de_l_equipe_ne_voit_que_ses_compteurs(): void
    {
        // Rôles de l'équipe activés : sinon tout admin a tous les droits
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['features' => ['admin_roles' => true]])->assertOk();

        $counts = $this->signIn($this->makeAdmin(super: false, permissions: ['claims.manage']))
            ->getJson('/api/admin/counts')->assertOk()->json('counts');

        $this->assertSame(['claims'], array_keys($counts));
    }

    public function test_un_client_n_a_pas_acces_aux_compteurs(): void
    {
        $client = $this->makeUser(UserRole::Client);

        $this->signIn($client)->getJson('/api/vendor/counts')->assertForbidden();
        $this->signIn($client)->getJson('/api/admin/counts')->assertForbidden();
    }
}
