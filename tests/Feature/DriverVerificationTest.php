<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class DriverVerificationTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_un_livreur_ne_peut_etre_valide_sans_dossier_caution_et_numero_verifie(): void
    {
        // S'assure que la vérification WhatsApp est active pendant le test
        config(['whatsapp.driver' => 'log']);

        $admin  = $this->makeAdmin();
        $driver = $this->makeDriver(validated: false);

        $this->signIn($admin);
        $validate = fn () => $this->patchJson("/api/admin/users/{$driver->id}", ['is_validated' => true]);

        // 1. Échec : ni dossier, ni Mobile Money, ni caution
        $validate()->assertStatus(422);

        // 2. Dossier d'identité complet, mais sans compte Mobile Money ni caution suffisante
        $driver->driverProfile->update([
            'id_document_type'   => 'carte_electeur',
            'id_document_number' => '123456',
            'id_document_photo'  => 'drivers/documents/carte_test.jpg',
            'guarantor_name'     => 'Marie',
            'guarantor_phone'    => '243811111111',
        ]);

        $this->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 20])->assertOk();
        $validate()->assertStatus(422); // Échec : caution insuffisante (20 < 50 USD) et Mobile Money manquant

        // 3. Caution complète (20 + 30 = 50 USD), mais Mobile Money encore manquant
        $this->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 30])->assertOk();
        $validate()->assertStatus(422); // Échec : Mobile Money manquant

        // 4. Ajout du compte Mobile Money, mais numéro de téléphone non vérifié
        $driver->driverProfile->update([
            'mobile_money_provider' => 'mpesa',
            'mobile_money_number'   => '243822222222',
        ]);

        $driver->forceFill(['phone_verified_at' => null])->save();
        $validate()->assertStatus(422); // Échec : numéro WhatsApp non vérifié

        // 5. Tout est complet et vérifié : la validation réussit
        $driver->forceFill(['phone_verified_at' => now()])->save();
        $validate()->assertOk();

        $this->assertTrue($driver->driverProfile->fresh()->is_validated);
    }

    public function test_un_vendeur_ne_peut_etre_valide_sans_numero_verifie(): void
    {
        config(['whatsapp.driver' => 'log']);

        $admin  = $this->makeAdmin();
        $vendor = $this->makeVendor(validated: false);

        $this->signIn($admin);
        $validate = fn () => $this->patchJson("/api/admin/users/{$vendor->id}", ['is_validated' => true]);

        $vendor->forceFill(['phone_verified_at' => null])->save();
        $validate()->assertStatus(422); // Vérifie le correctif dans AdminUserController::update()

        $vendor->forceFill(['phone_verified_at' => now()])->save();
        $validate()->assertOk();

        $this->assertEquals(1, $vendor->vendorProfile->fresh()->is_validated);

    }

    public function test_la_caution_peut_etre_retenue_pour_couvrir_une_perte(): void
    {
        $admin  = $this->makeAdmin();
        $driver = $this->makeDriver();

        $this->signIn($admin);
        $this->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 50])->assertOk();

        $this->postJson("/api/admin/drivers/{$driver->id}/deposit/deduct", ['currency' => 'USD', 'amount' => 20, 'note' => 'Colis perdu'])
            ->assertOk();

        $this->postJson("/api/admin/drivers/{$driver->id}/deposit/deduct", ['currency' => 'USD', 'amount' => 100])
            ->assertStatus(422); // plus que la caution restante (30 USD)
    }
}
