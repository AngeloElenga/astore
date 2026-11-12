<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function payload(array $extra = []): array
    {
        return array_merge([
            'name' => 'Jean', 'email' => 'jean@test.local', 'phone' => '+243 81 234 5678',
            'password' => 'Password123', 'password_confirmation' => 'Password123',
        ], $extra);
    }

    public function test_un_client_s_inscrit_mais_personne_ne_devient_admin(): void
    {
        $this->fakeWhatsApp();

        $this->postJson('/api/register', $this->payload(['role' => 'client']))
            ->assertCreated()
            ->assertJsonStructure(['user', 'token'])
            ->assertJsonPath('user.phoneVerified', false);

        $this->postJson('/api/register', $this->payload(['email' => 'autre@test.local', 'role' => 'admin']))
            ->assertStatus(422);
    }

    public function test_le_telephone_est_obligatoire(): void
    {
        $payload = $this->payload();
        unset($payload['phone']);

        $this->postJson('/api/register', $payload)->assertStatus(422);
    }

    public function test_un_vendeur_doit_accepter_whatsapp(): void
    {
        $this->fakeWhatsApp();

        $this->postJson('/api/register', $this->payload(['role' => 'vendeur']))->assertStatus(422);

        $this->postJson('/api/register', $this->payload(['role' => 'vendeur', 'accept_whatsapp' => true]))
            ->assertCreated();
    }

    public function test_mauvais_mot_de_passe_refuse(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'mauvais'])->assertStatus(422);
    }

    public function test_un_client_ne_voit_pas_les_statistiques_admin(): void
    {
        [$client] = $this->makeClient();

        $this->signIn($client)->getJson('/api/admin/stats')->assertForbidden();
    }

    public function test_un_vendeur_ne_modifie_pas_le_produit_d_un_autre(): void
    {
        $a = $this->makeVendor();
        $b = $this->makeVendor();
        $product = $this->makeProduct($a);

        $this->signIn($b)->putJson("/api/vendor/products/{$product->id}", ['price' => 1])->assertForbidden();
    }

    public function test_un_client_ne_voit_pas_la_commande_d_un_autre(): void
    {
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();
        [$other] = $this->makeClient();

        $orderId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertCreated()
            ->json('orders.0.id');

        $this->signIn($other)->getJson("/api/orders/{$orderId}")->assertForbidden();
    }

    public function test_un_livreur_non_valide_est_bloque(): void
    {
        $driver = $this->makeDriver(validated: false);

        $this->signIn($driver)->getJson('/api/driver/orders/available')->assertForbidden();
    }
}