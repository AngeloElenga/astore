<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class FavoriteVendorTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_un_client_met_une_boutique_en_favori(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)
            ->putJson("/api/me/favorite-vendors/{$vendor->id}")
            ->assertNoContent();

        $this->signIn($client)
            ->getJson('/api/me/favorite-vendors')
            ->assertOk()
            ->assertJsonPath('data.0.id', $vendor->id)
            ->assertJsonPath('data.0.businessName', 'Boutique Test')
            ->assertJsonPath('meta.total', 1);
    }

    public function test_les_identifiants_seuls_colorent_les_coeurs(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();

        $this->signIn($client)
            ->getJson('/api/me/favorite-vendors/ids')
            ->assertOk()
            ->assertJsonPath('ids', [$vendor->id]);
    }

    public function test_mettre_deux_fois_la_meme_boutique_ne_cree_quune_ligne(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();
        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();

        $this->assertSame(1, DB::table('favorite_vendors')->where('user_id', $client->id)->count());
    }

    public function test_un_client_retire_une_boutique_de_ses_favoris(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();
        $this->signIn($client)->deleteJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();

        $this->signIn($client)
            ->getJson('/api/me/favorite-vendors')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    public function test_une_boutique_non_validee_est_introuvable(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor(validated: false);

        $this->signIn($client)
            ->putJson("/api/me/favorite-vendors/{$vendor->id}")
            ->assertNotFound();
    }

    public function test_les_favoris_sont_reserves_aux_clients(): void
    {
        // Un vendeur n'a pas de favoris : le groupe de routes `role:client`
        // le refuse. Il ne peut donc pas non plus suivre sa propre boutique.
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($vendor)
            ->putJson("/api/me/favorite-vendors/{$vendor->id}")
            ->assertForbidden();

        $this->signIn($vendor)
            ->getJson('/api/me/favorite-vendors')
            ->assertForbidden();
    }

    public function test_une_boutique_fermee_disparait_de_la_liste_mais_reste_retirable(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();

        // La boutique ferme : elle ne doit plus apparaître dans les favoris…
        $vendor->forceFill(['is_active' => false])->save();

        $this->signIn($client)
            ->getJson('/api/me/favorite-vendors')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        // …mais le client doit pouvoir nettoyer son favori malgré tout.
        $this->signIn($client)
            ->deleteJson("/api/me/favorite-vendors/{$vendor->id}")
            ->assertNoContent();

        $this->assertSame(0, DB::table('favorite_vendors')->where('user_id', $client->id)->count());
    }

    public function test_la_page_boutique_dit_si_elle_est_en_favori(): void
    {
        [$client] = $this->makeClient();
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($client)
            ->getJson("/api/vendors/{$vendor->id}")
            ->assertOk()
            ->assertJsonPath('isFavorite', false)
            ->assertJsonPath('followersCount', 0);

        $this->signIn($client)->putJson("/api/me/favorite-vendors/{$vendor->id}")->assertNoContent();

        $this->signIn($client)
            ->getJson("/api/vendors/{$vendor->id}")
            ->assertOk()
            ->assertJsonPath('isFavorite', true)
            ->assertJsonPath('followersCount', 1);
    }

    public function test_un_visiteur_non_connecte_voit_un_coeur_vide(): void
    {
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->getJson("/api/vendors/{$vendor->id}")
            ->assertOk()
            ->assertJsonPath('isFavorite', false);
    }

    public function test_les_favoris_demandent_une_connexion(): void
    {
        $this->getJson('/api/me/favorite-vendors')->assertUnauthorized();
    }
}
