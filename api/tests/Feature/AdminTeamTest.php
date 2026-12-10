<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class AdminTeamTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function enableRoles($super): void
    {
        $this->signIn($super)->putJson('/api/admin/settings', ['features' => ['admin_roles' => true]])->assertOk();
    }

    public function test_interrupteur_eteint_tout_admin_a_tout(): void
    {
        $admin = $this->makeAdmin(super: false);
        $this->signIn($admin)->getJson('/api/admin/settings')->assertOk();
    }

    public function test_un_sous_admin_ne_fait_que_ce_que_son_role_permet(): void
    {
        $super = $this->makeAdmin();
        $this->enableRoles($super);
        $support = $this->makeAdmin(super: false, permissions: config('admin_permissions.profiles.support.permissions'));

        $this->signIn($support)->getJson('/api/admin/orders')->assertOk();
        $this->getJson('/api/admin/settings')->assertForbidden()->assertJsonPath('code', 'permission_denied');
        $this->getJson('/api/admin/team')->assertForbidden();
        $me = $this->getJson('/api/me')->assertJsonPath('isSuperAdmin', false)->json();
        $this->assertContains('claims.manage', $me['adminPermissions']);
        $this->assertNotContains('settings.manage', $me['adminPermissions']);
    }

    public function test_le_super_admin_gere_l_equipe(): void
    {
        $super = $this->makeAdmin();
        $this->enableRoles($super);
        [$client] = $this->makeClient();

        $this->signIn($super)->postJson('/api/admin/team', [
            'login' => $client->email, 'title' => 'Finances',
            'permissions' => ['finance.view', 'finance.manage'], 'refund_limit' => 50,
        ])->assertCreated()->assertJsonPath('title', 'Finances');

        $this->assertSame(UserRole::Admin, $client->fresh()->role);

        $this->patchJson("/api/admin/team/{$client->id}", ['permissions' => ['finance.view']])->assertOk()
            ->assertJsonPath('permissions', ['finance.view']);

        // Le dernier Super Admin ne peut pas se retirer
        $this->deleteJson("/api/admin/team/{$super->id}")->assertStatus(422);

        $this->deleteJson("/api/admin/team/{$client->id}")->assertNoContent();
        $this->assertSame(UserRole::Client, $client->fresh()->role);
    }

    public function test_le_plafond_de_remboursement_s_applique(): void
    {
        $super = $this->makeAdmin();
        $this->enableRoles($super);
        $finance = $this->makeAdmin(super: false, permissions: ['finance.view', 'finance.manage']);
        $finance->forceFill(['admin_refund_limit' => 20])->save();
        $driver = $this->makeDriver();

        $this->signIn($finance)->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 50])
            ->assertForbidden();
        $this->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 15])->assertOk();
    }

    public function test_chaque_modification_est_journalisee_avec_avant_apres(): void
    {
        $super = $this->makeAdmin();
        $this->signIn($super)->putJson('/api/admin/settings', ['fees' => ['vendor_percent' => 7]])->assertOk();

        $log = AuditLog::latest('id')->first();
        $this->assertSame('Paramètres modifiés', $log->label);
        $this->assertSame($super->id, $log->user_id);
        $this->assertEquals(7, $log->changes['fees.vendor_percent']['after']);

        $this->getJson('/api/admin/audit')->assertOk()->assertJsonPath('data.0.label', 'Paramètres modifiés');
        $this->getJson('/api/admin/users')->assertOk();
        $this->assertSame(1, AuditLog::count());   // une simple consultation n'est pas journalisée
    }

    public function test_la_double_verification_est_exigee(): void
    {
        config(['astore.security.admin_2fa_required' => true]);
        $admin = $this->makeAdmin();
        $admin->forceFill(['two_factor_confirmed_at' => null])->save();

        $this->signIn($admin)->getJson('/api/admin/orders')->assertForbidden()->assertJsonPath('code', 'two_factor_required');
    }
}
