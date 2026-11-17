<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class AccessTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_un_utilisateur_change_son_nom(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->signIn($user)->patchJson('/api/me/profile', ['name' => 'Jean Mukendi'])
            ->assertOk()
            ->assertJsonPath('name', 'Jean Mukendi');

        $this->patchJson('/api/me/profile', ['name' => 'J'])->assertStatus(422);
    }

    public function test_l_admin_voit_les_profils_et_seul_lui_voit_la_piece_d_identite(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $admin  = $this->makeAdmin();
        $driver = $this->makeDriver();
        $path   = \Illuminate\Http\UploadedFile::fake()->image('carte.jpg')->store('id-documents', 'local');
        $driver->driverProfile->forceFill(['id_document_photo' => $path])->save();

        $this->signIn($admin)->getJson("/api/admin/users/{$driver->id}")
            ->assertOk()
            ->assertJsonPath('driverProfile.hasIdDocumentPhoto', true)
            ->assertJsonPath('isValidated', true);

        $this->get("/api/admin/users/{$driver->id}/id-document")->assertOk();

        $this->signIn($driver)->getJson("/api/admin/users/{$driver->id}/id-document")->assertForbidden();
    }

    public function test_l_admin_enregistre_la_caution_puis_valide_le_livreur(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $admin  = $this->makeAdmin();
        $driver = $this->makeDriver(validated: false);
        $driver->driverProfile->forceFill([
            'id_document_type' => 'passeport', 'id_document_number' => 'P1',
            'id_document_photo' => 'id-documents/x.jpg', 'guarantor_name' => 'Garant', 'guarantor_phone' => '243890001111',
            'mobile_money_provider' => 'mpesa', 'mobile_money_number' => '243810002222',
        ])->save();

        $this->signIn($admin)->patchJson("/api/admin/users/{$driver->id}", ['is_validated' => true])->assertStatus(422);

        $this->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 50, 'note' => 'Espèces au bureau'])
            ->assertOk()->assertJsonPath('deposit', 50);

        $this->getJson("/api/admin/drivers/{$driver->id}/money")->assertOk()->assertJsonPath('balances.USD.deposit', 50);

        $this->patchJson("/api/admin/users/{$driver->id}", ['is_validated' => true])->assertOk();
    }

    public function test_les_interrupteurs_sont_lisibles_par_tous(): void
    {
        config(['astore.features.claims' => true]);

        $this->getJson('/api/features')->assertOk()->assertJsonPath('claims', true);
    }
}
 
