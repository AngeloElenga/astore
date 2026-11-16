<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;
use Illuminate\Http\UploadedFile;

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

    public function test_le_profil_livreur_garde_la_photo_et_verrouille_l_identite_apres_validation(): void
    {
        Storage::fake('local');
        $driver = $this->makeUser(UserRole::Livreur);
        $driver->driverProfile()->delete();

        $profile = [
            'vehicle_type' => 'moto', 'license_plate' => 'KIN-123',
            'id_document_type' => 'carte_electeur', 'id_document_number' => 'A123',
            'guarantor_name' => 'Papa Mukendi', 'guarantor_phone' => '+243 89 000 1111',
            'mobile_money_provider' => 'mpesa', 'mobile_money_number' => '+243 81 000 2222',
        ];

        // Première fois : la photo est obligatoire
        $this->signIn($driver)->postJson('/api/driver/profile', $profile + ['_method' => 'PUT'])->assertStatus(422);

        $this->post('/api/drviver/profile', $profile + ['_method' => 'PUT', 'id_document_photo' => UploadedFile::fake()->image('carte.jpg')], ['Accept' => 'application/json'])->dump();
        $this->post('/api/driver/profile', $profile + ['_method' => 'PUT', 'id_document_photo' => UploadedFile::fake()->image('carte.jpg')], ['Accept' => 'application/json'])
            ->assertOk();

        $path = $driver->fresh()->driverProfile->id_document_photo;
        $this->assertNotNull($path);
        Storage::disk('local')->assertExists($path);

        // Ensuite : on change la plaque sans renvoyer la photo
        $this->putJson('/api/driver/profile', array_merge($profile, ['license_plate' => 'KIN-999']))->assertOk();

        // Une fois validé : l'identité est verrouillée, le véhicule reste modifiable
        $driver->driverProfile->forceFill(['is_validated' => true])->save();

        $this->putJson('/api/driver/profile', array_merge($profile, ['id_document_number' => 'B999']))->assertStatus(422);
        $this->putJson('/api/driver/profile', [
            'vehicle_type' => 'moto', 'license_plate' => 'KIN-777',
            'mobile_money_provider' => 'mpesa', 'mobile_money_number' => '+243 81 000 2222',
        ])->assertOk();
    }
}
