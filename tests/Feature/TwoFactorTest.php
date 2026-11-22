<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PragmaRX\Google2FA\Google2FA;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class TwoFactorTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_l_admin_active_la_double_authentification_puis_se_connecte_avec_un_code(): void
    {
        $google = new Google2FA();
        config(['astore.security.admin_2fa_required' => true]);
        $admin  = $this->makeAdmin();
        $admin->forceFill(['two_factor_secret' => null, 'two_factor_confirmed_at' => null])->save();

        // Sans double authentification, l'administration est fermée
        $this->signIn($admin)->getJson('/api/admin/stats')->assertStatus(403)->assertJsonPath('code', 'two_factor_required');

        $secret = $this->postJson('/api/me/2fa/setup', ['current_password' => 'Password123'])->assertOk()->json('secret');
        $codes  = $this->postJson('/api/me/2fa/confirm', ['code' => $google->getCurrentOtp($secret)])->assertOk()->json('recoveryCodes');
        $this->assertCount(8, $codes);

        $this->getJson('/api/admin/stats')->assertOk();

        // Connexion : le mot de passe ne suffit plus
        $this->app['auth']->forgetGuards();
        $login = $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'Password123'])
            ->assertOk()->assertJsonPath('twoFactorRequired', true)->assertJsonMissingPath('token');

        $this->postJson('/api/auth/2fa', ['challenge' => $login->json('challenge'), 'code' => '000000'])->assertStatus(422);

        // Un code de secours fonctionne une fois
        $this->postJson('/api/auth/2fa', ['challenge' => $login->json('challenge'), 'code' => $codes[0]])->assertOk()->assertJsonStructure(['token']);
        $this->postJson('/api/auth/2fa', ['challenge' => $login->json('challenge'), 'code' => $codes[0]])->assertStatus(422);
    }

    public function test_un_admin_ne_peut_pas_desactiver_sa_double_authentification(): void
    {
        $admin = $this->makeAdmin();
        $admin->forceFill(['two_factor_secret' => 'X', 'two_factor_confirmed_at' => now()])->save();

        $this->signIn($admin)->deleteJson('/api/me/2fa', ['code' => '123456'])->assertForbidden();
    }
}