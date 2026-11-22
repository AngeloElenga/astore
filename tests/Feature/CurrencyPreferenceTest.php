<?php

namespace Tests\Feature;

use App\Models\ExchangeRate;
use App\Models\UserNotification;
use Illuminate\Support\Facades\Http;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class CurrencyPreferenceTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_client_choisit_sa_devise_d_affichage(): void
    {
        [$client] = $this->makeClient();

        $this->signIn($client)->putJson('/api/me/preferences/currency', ['currency' => 'CDF'])->assertOk();
        $this->assertSame('CDF', $client->fresh()->display_currency);
        $this->getJson('/api/me')->assertJsonPath('displayCurrency', 'CDF');

        $this->putJson('/api/me/preferences/currency', ['currency' => null])->assertOk();
        $this->assertNull($client->fresh()->display_currency);
    }

    public function test_le_taux_automatique_est_applique_s_il_est_plausible(): void
    {
        $admin = $this->makeAdmin();
        $this->setRate(2800);
        $this->signIn($admin)->putJson('/api/admin/settings', ['fx' => ['source' => 'auto']])->assertOk();

        // Deux relevés successifs : 2 850,5 puis un saut à 4 000
        Http::fake(['*' => Http::sequence()
            ->push(['rates' => ['CDF' => 2850.5]])
            ->push(['rates' => ['CDF' => 4000]])]);
        $this->artisan('fx:refresh')->assertSuccessful();
        $this->assertSame('auto', ExchangeRate::latest('id')->first()->source);
        $this->assertEqualsWithDelta(2850.5, (float) ExchangeRate::latest('id')->first()->rate, 0.01);

        // Saut de 40 % : refusé, l'équipe est prévenue
        $this->artisan('fx:refresh')->assertSuccessful();
        $this->assertEqualsWithDelta(2850.5, (float) ExchangeRate::latest('id')->first()->rate, 0.01);
        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'fx.jump')->exists());
    }

    public function test_l_equipe_est_prevenue_d_un_taux_perime(): void
    {
        $admin = $this->makeAdmin();
        $this->setRate(2800);
        ExchangeRate::query()->update(['created_at' => now()->subDays(3)]);

        $this->artisan('fx:refresh')->assertSuccessful();
        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'fx.stale')->exists());
    }
}
