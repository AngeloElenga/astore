<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class DriverMoneyTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_livreur_voit_sa_caution_son_niveau_et_ses_consignes(): void
    {
        $driver = $this->makeDriver();
        $admin  = $this->makeAdmin();

        $this->signIn($admin)->postJson("/api/admin/drivers/{$driver->id}/deposit", ['currency' => 'USD', 'amount' => 50, 'note' => 'Reçu 001'])->assertOk();

        $this->signIn($driver)->getJson('/api/driver/money')
            ->assertOk()
            ->assertJsonPath('balances.USD.deposit', 50)
            ->assertJsonPath('level.confirmedDeliveries', 0)
            ->assertJsonPath('level.isTrusted', false)
            ->assertJsonPath('history.0.kind', 'deposit_received')
            ->assertJsonStructure(['remitInstructions', 'cashLimit', 'ratings']);
    }

    public function test_une_grosse_commande_est_montree_mais_verrouillee_pour_un_nouveau_livreur(): void
    {
        config(['astore.driver.high_value' => ['USD' => 10, 'CDF' => 28000]]);
        [$order] = $this->readyOrder();
        $driver = $this->makeDriver();

        $this->signIn($driver)->getJson('/api/driver/orders/available')
            ->assertOk()
            ->assertJsonPath('0.id', $order->id)
            ->assertJsonPath('0.lockedReason', fn ($reason) => str_contains((string) $reason, 'Grosse commande'));

        $this->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);
    }
}
