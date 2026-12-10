<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Services\LedgerService;
use App\Services\LegalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class LegalAndAccountTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private string $text = "Conditions d'utilisation d'AStore. Texte d'exemple, à faire rédiger par un juriste avant l'ouverture.";

    private function register(array $extra = [])
    {
        return $this->postJson('/api/register', array_merge([
            'name' => 'Jean', 'email' => 'jean@test.local', 'phone' => '+243 81 234 5678',
            'password' => 'Password123', 'password_confirmation' => 'Password123',
        ], $extra));
    }

    public function test_publier_des_conditions_les_rend_obligatoires(): void
    {
        $this->fakeWhatsApp();
        app(LegalService::class)->publish($this->makeAdmin(), 'terms', $this->text);

        $this->getJson('/api/legal/terms')->assertOk()->assertJsonPath('version', 1);

        $this->register()->assertStatus(422);
        $this->register(['accept_terms' => true])->assertCreated()->assertJsonPath('user.legalPending', []);
    }

    public function test_une_nouvelle_version_bloque_jusqu_a_acceptation(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();

        $this->signIn($this->makeAdmin())->postJson('/api/admin/legal', ['type' => 'terms', 'content' => $this->text])->assertCreated();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertForbidden()
            ->assertJsonPath('code', 'terms_not_accepted');

        $this->postJson('/api/me/legal/accept')->assertOk();

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();
    }

    public function test_l_export_contient_les_donnees_de_l_utilisateur(): void
    {
        [$order, , $client] = $this->readyOrder();

        $this->signIn($client)->getJson('/api/me/export')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="astore-mes-donnees.json"')
            ->assertJsonPath('profile.email', $client->email)
            ->assertJsonPath('orders.0.order_number', $order->order_number)
            ->assertJsonMissingPath('orders.0.pickup_code');
    }

    public function test_suppression_refusee_tant_qu_une_commande_est_en_cours(): void
    {
        [, , $client] = $this->readyOrder();

        $this->signIn($client)->deleteJson('/api/me', ['confirmation' => 'SUPPRIMER', 'current_password' => 'Password123'])
            ->assertStatus(422);
    }

    public function test_suppression_anonymise_le_compte(): void
    {
        [$order, , $client] = $this->readyOrder();
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);
        $email = $client->email;

        $this->signIn($client);
        $this->deleteJson('/api/me', ['confirmation' => 'supprimer', 'current_password' => 'Password123'])->assertStatus(422);
        $this->deleteJson('/api/me', ['confirmation' => 'SUPPRIMER', 'current_password' => 'faux'])->assertStatus(422);
        $this->deleteJson('/api/me', ['confirmation' => 'SUPPRIMER', 'current_password' => 'Password123'])->assertOk();

        $client->refresh();
        $this->assertSame('Compte supprimé', $client->name);
        $this->assertNull($client->phone);
        $this->assertFalse($client->is_active);
        $this->assertNotNull($client->anonymized_at);
        $this->assertSame(0, $client->addresses()->count());
        $this->assertSame(0, $client->tokens()->count());

        // L'historique de la commande reste
        $this->assertSame($client->id, $order->fresh()->client_id);

        $this->postJson('/api/login', ['email' => $email, 'password' => 'Password123'])->assertStatus(422);
    }

    public function test_un_vendeur_avec_de_l_argent_ne_peut_pas_supprimer_son_compte(): void
    {
        $vendor = $this->makeVendor();
        app(LedgerService::class)->add(LedgerAccount::Vendor, $vendor->id, Currency::Usd, 1000, 'order_sale');

        $this->signIn($vendor)->deleteJson('/api/me', ['confirmation' => 'SUPPRIMER', 'current_password' => 'Password123'])
            ->assertStatus(422);
    }
}
