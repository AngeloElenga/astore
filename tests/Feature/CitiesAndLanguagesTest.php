<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Services\Notifier;
use App\Support\Cities;
use App\Support\Communes;
use App\Support\Translate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class CitiesAndLanguagesTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    protected function tearDown(): void
    {
        Translate::setCurrent(null);
        Translate::flush();
        parent::tearDown();
    }

    // ─── Langues : anglais, portugais, espagnol ──────────────────

    public function test_les_nouvelles_langues_restent_fermees_tant_que_leur_interrupteur_est_eteint(): void
    {
        Translate::flush();
        $this->assertSame(['fr', 'ln', 'sw'], Translate::available());
        $this->assertSame('fr', Translate::normalize('en'));
        $this->assertSame('Autre raison.', Translate::text('Autre raison.', 'en'));

        config(['astore.features.lang_en' => true, 'astore.features.lang_pt' => true]);
        Translate::flush();
        $this->assertSame(['fr', 'ln', 'sw', 'en', 'pt'], Translate::available());
        $this->assertSame('en', Translate::normalize('en-GB'));
        $this->assertSame('Other reason.', Translate::text('Autre raison.', 'en'));
        $this->assertSame('Outro motivo.', Translate::text('Autre raison.', 'pt'));
        $this->assertSame('Order CMD-9 delivered', Translate::text('Commande CMD-9 livrée', 'en'));
        $this->assertSame('fr', Translate::normalize('es'));   // l'espagnol reste fermé
    }

    public function test_la_langue_du_navigateur_sert_quand_le_site_n_en_envoie_pas(): void
    {
        config(['astore.features.lang_pt' => true]);
        Translate::flush();

        // Navigateur en portugais d'Angola, puis anglais : le portugais est ouvert, il passe en premier
        $this->assertSame('pt', Translate::fromAcceptLanguage('pt-AO,pt;q=0.9,en;q=0.8'));
        // Anglais fermé : rien à proposer, le site reste en français
        $this->assertNull(Translate::fromAcceptLanguage('en-US,en;q=0.9'));
        // L'ordre de préférence du navigateur compte
        $this->assertSame('sw', Translate::fromAcceptLanguage('de;q=0.9,sw;q=0.8,pt;q=0.5'));

        [$client] = $this->makeClient();
        app(Notifier::class)->notify($client, 'order.acceptee', 'Commande CMD-1 acceptée', 'Autre raison.');

        // Sans X-Locale, la notification suit le navigateur, sans changer la langue du compte
        $this->signIn($client)->withHeader('Accept-Language', 'pt-AO,pt;q=0.9')->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.title', 'Encomenda CMD-1 aceite');
        $this->assertSame('fr', $client->fresh()->locale);

        // Le choix fait sur le site (X-Locale) passe avant le navigateur, et il est mémorisé
        $this->withHeaders(['Accept-Language' => 'pt', 'X-Locale' => 'ln'])->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.title', 'Commande CMD-1 endimami');
        $this->assertSame('ln', $client->fresh()->locale);

        // Langue éteinte entre-temps : retour au français
        config(['astore.features.lang_pt' => false]);
        $this->withHeader('X-Locale', 'pt')->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.title', 'Commande CMD-1 acceptée');
    }

    public function test_les_dictionnaires_couvrent_les_memes_messages_avec_les_memes_emplacements(): void
    {
        $reference = json_decode((string) file_get_contents(resource_path('i18n/ln.json')), true);
        foreach (['en', 'pt', 'es'] as $lang) {
            $dict = json_decode((string) file_get_contents(resource_path("i18n/{$lang}.json")), true);
            $this->assertSame(array_keys($reference), array_keys($dict), "{$lang}.json : messages différents de ln.json");
            foreach ($dict as $source => $target) {
                preg_match_all('/\{\d\}/', $source, $a);
                preg_match_all('/\{\d\}/', $target, $b);
                sort($a[0]);
                sort($b[0]);
                $this->assertSame($a[0], $b[0], "{$lang}.json : emplacements différents pour « {$source} »");
            }
        }
    }

    // ─── Villes ──────────────────────────────────────────────────

    public function test_une_seule_ville_tant_que_l_interrupteur_est_eteint(): void
    {
        config(['astore.cities.enabled' => ['Kinshasa', 'Lubumbashi']]);

        $this->getJson('/api/cities')->assertOk()
            ->assertJsonPath('multiCity', false)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Kinshasa')
            ->assertJsonCount(24, 'data.0.communes');

        config(['astore.features.multi_city' => true]);
        $this->getJson('/api/cities')->assertOk()
            ->assertJsonPath('multiCity', true)
            ->assertJsonPath('data.1.name', 'Lubumbashi')
            ->assertJsonPath('data.1.communes', ['Annexe', 'Kamalondo', 'Kampemba', 'Katuba', 'Kenya', 'Lubumbashi', 'Ruashi']);
        $this->getJson('/api/communes?city=Lubumbashi')->assertOk()->assertJsonPath('data.0', 'Annexe');
    }

    public function test_les_communes_dependent_de_la_ville(): void
    {
        $this->assertSame('Limete', Communes::normalize('limete'));
        $this->assertSame('Kalamu', Communes::guess('Q. Matonge'));
        $this->assertNull(Communes::normalize('Limete', 'Lubumbashi'));
        $this->assertSame('Kampemba', Communes::normalize('kampemba', 'lubumbashi'));
        $this->assertSame('Karisimbi', Communes::guessIn('Goma', 'Quartier Katindo, Karisimbi'));
        $this->assertNull(Communes::guessIn('Goma', 'Q. Matonge'));   // les surnoms de Kinshasa ne valent qu'à Kinshasa
        $this->assertSame('Mbuji-Mayi', Cities::normalize('mbuji mayi'));
        $this->assertSame('Kinshasa', Cities::of('Ville inconnue'));
    }

    public function test_boutiques_produits_et_livreurs_restent_dans_leur_ville(): void
    {
        config(['astore.features.multi_city' => true, 'astore.cities.enabled' => ['Kinshasa', 'Lubumbashi']]);

        $kin = $this->makeVendor();
        $kinProduct = $this->makeProduct($kin, 20);
        $lubum = $this->makeVendor();
        $lubum->vendorProfile->update(['city' => 'lubumbashi', 'commune' => 'Kampemba', 'latitude' => -11.66, 'longitude' => 27.48]);
        $this->assertSame('Lubumbashi', $lubum->vendorProfile->fresh()->city);
        $lubumProduct = $this->makeProduct($lubum, 20);

        // Catalogue : Kinshasa par défaut, la ville choisie sinon (paramètre ou en-tête X-City)
        $this->getJson('/api/products')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $kinProduct->id);
        $this->getJson('/api/products?city=Lubumbashi')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $lubumProduct->id);
        $this->withHeader('X-City', 'Lubumbashi')->getJson('/api/vendors')->assertOk()->assertJsonCount(1, 'data');
        // Ville fermée : retour à Kinshasa
        $this->getJson('/api/products?city=Goma')->assertOk()->assertJsonPath('data.0.id', $kinProduct->id);

        // Une boutique de Lubumbashi ne livre pas une adresse de Kinshasa
        [$client, $address] = $this->makeClient();
        $this->checkout($client, $address, [['product_id' => $lubumProduct->id, 'quantity' => 1]])
            ->assertStatus(422)->assertJsonValidationErrors('items');

        // Une commande de Kinshasa n'est visible que des livreurs de Kinshasa
        $id = $this->checkout($client, $address, [['product_id' => $kinProduct->id, 'quantity' => 1]])->assertCreated()->json('id');
        $order = Order::where('checkout_id', $id)->firstOrFail();
        $this->assertSame('Kinshasa', $order->pickup_city);
        $this->payCheckout($id);
        $this->readyByVendor($kin, $order);

        $other = $this->makeDriver();
        $other->driverProfile->update(['city' => 'Lubumbashi']);
        $this->signIn($other)->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0);
        $this->postJson("/api/driver/orders/{$order->id}/claim")->assertStatus(409);

        $this->signIn($this->makeDriver())->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(1);
    }

    public function test_ville_de_la_boutique_et_du_livreur_choisie_parmi_les_villes_ouvertes(): void
    {
        config(['astore.features.multi_city' => true, 'astore.cities.enabled' => ['Kinshasa', 'Goma']]);
        $vendor = $this->makeVendor();
        $body = ['business_name' => 'Boutique Test', 'street' => 'Avenue Test', 'latitude' => -1.68, 'longitude' => 29.22];

        $this->signIn($vendor)->putJson('/api/vendor/profile', $body + ['city' => 'Bukavu'])
            ->assertStatus(422)->assertJsonValidationErrors('city');
        $this->putJson('/api/vendor/profile', $body + ['city' => 'Goma', 'commune' => 'Limete'])
            ->assertStatus(422)->assertJsonValidationErrors('commune');
        $this->putJson('/api/vendor/profile', $body + ['city' => 'Goma', 'commune' => 'Karisimbi'])->assertOk();

        $driver = $this->makeDriver();
        $this->signIn($driver)->getJson('/api/driver/work')->assertOk()
            ->assertJsonPath('city', 'Kinshasa')->assertJsonPath('cities', ['Kinshasa', 'Goma']);
        $this->putJson('/api/driver/work', ['city' => 'Goma', 'zones' => ['Goma'], 'schedule' => []])->assertOk()
            ->assertJsonPath('city', 'Goma')->assertJsonPath('communes', ['Goma', 'Karisimbi']);
        $this->putJson('/api/driver/work', ['city' => 'Matadi', 'zones' => [], 'schedule' => []])
            ->assertStatus(422)->assertJsonValidationErrors('city');
    }
}
