<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function reset(string $code, string $password = 'NouveauMotDePasse1')
    {
        return $this->postJson('/api/auth/reset-password', [
            'phone' => '243812345678', 'code' => $code,
            'password' => $password, 'password_confirmation' => $password,
        ]);
    }

    public function test_reinitialisation_complete_par_code_whatsapp(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $user     = $this->makeUser(UserRole::Client);
        $user->createToken('ancienne-connexion');

        $this->postJson('/api/auth/forgot-password', ['phone' => '+243 81 234 5678'])->assertOk();
        $this->assertCount(1, $whatsapp->otps);

        $this->reset($whatsapp->lastOtp())->assertOk();

        $this->assertSame(0, $user->tokens()->count());   // les anciennes connexions sont coupées

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'NouveauMotDePasse1'])->assertOk();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Password123'])->assertStatus(422);
    }

    public function test_un_numero_inconnu_ou_non_verifie_recoit_la_meme_reponse_sans_code(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $this->makeUser(UserRole::Client, verified: false);

        $this->postJson('/api/auth/forgot-password', ['phone' => '243812345678'])->assertOk()->assertJsonPath('sent', true);
        $this->postJson('/api/auth/forgot-password', ['phone' => '243899999999'])->assertOk()->assertJsonPath('sent', true);

        $this->assertCount(0, $whatsapp->otps);
    }

    public function test_un_mauvais_code_ne_change_rien_et_5_essais_invalident_le_code(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $user     = $this->makeUser(UserRole::Client);

        $this->postJson('/api/auth/forgot-password', ['phone' => '243812345678'])->assertOk();
        $real  = $whatsapp->lastOtp();
        $wrong = $real === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 5; $i++) {
            $this->reset($wrong)->assertStatus(422);
        }

        $this->reset($real)->assertStatus(422);   // même le bon code ne passe plus

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Password123'])->assertOk();
    }

    public function test_on_ne_peut_pas_redemander_un_code_chaque_seconde(): void
    {
        $this->fakeWhatsApp();
        $this->makeUser(UserRole::Client);

        $this->postJson('/api/auth/forgot-password', ['phone' => '243812345678'])->assertOk();
        $this->postJson('/api/auth/forgot-password', ['phone' => '243812345678'])->assertStatus(429);
    }

    public function test_changer_son_mot_de_passe_exige_l_ancien(): void
    {
        $user = $this->makeUser(UserRole::Client);
        $new  = ['password' => 'AutreMotDePasse1', 'password_confirmation' => 'AutreMotDePasse1'];

        $this->signIn($user)->patchJson('/api/me/password', ['current_password' => 'faux'] + $new)->assertStatus(422);
        $this->patchJson('/api/me/password', ['current_password' => 'Password123'] + $new)->assertOk();

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'AutreMotDePasse1'])->assertOk();
    }
}