<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Services\Ai\ChatAssistant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Http\Client\Request as HttpRequest;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class AssistantChatTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.ai.provider' => 'gemini',
            'services.ai.fallback' => null,
            'services.ai.gemini.key' => 'test-key',
            'services.ai.groq.key' => null,
        ]);
    }

    private function gemini(string $text = 'Votre commande est en route.'): void
    {
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => $text]]]]],
        ])]);
    }

    private function enable(array $features = ['ai_assistant' => true], ?int $dailyLimit = null): void
    {
        $payload = ['features' => $features];
        if ($dailyLimit !== null) {
            $payload['ai'] = ['chat_per_user_daily' => $dailyLimit];
        }
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', $payload)->assertOk();
    }

    /** Corps envoyé à Gemini lors du dernier appel. */
    private function sentBody(): string
    {
        $body = '';
        Http::assertSent(function (HttpRequest $request) use (&$body) {
            $body = $request->body();

            return str_contains($request->url(), 'generativelanguage');
        });

        return $body;
    }

    public function test_l_assistant_est_ferme_tant_que_l_interrupteur_est_eteint(): void
    {
        $this->signIn($this->makeUser(UserRole::Client))->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])
            ->assertNotFound();
    }

    public function test_un_client_recoit_une_reponse_et_le_nombre_de_questions_restantes(): void
    {
        $this->enable();
        $this->gemini('Votre commande est en route.');

        $this->signIn($this->makeUser(UserRole::Client))->postJson('/api/ai/assistant/chat', ['question' => 'Où est ma commande ?'])
            ->assertOk()
            ->assertJsonPath('answer', 'Votre commande est en route.')
            ->assertJsonPath('remaining', 19);
    }

    public function test_les_donnees_personnelles_ne_partent_jamais_chez_le_fournisseur(): void
    {
        $this->enable();
        $this->gemini();
        $client = $this->makeUser(UserRole::Client);

        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Mon numéro est le 0812 345 678, aidez-moi'])
            ->assertOk();

        $body = $this->sentBody();
        $this->assertStringNotContainsString($client->email, $body);
        $this->assertStringNotContainsString('243812345678', $body);
        $this->assertStringNotContainsString('812 345 678', $body);
        $this->assertStringContainsString('mes_dernieres_commandes', $body);
    }

    public function test_un_vendeur_voit_les_statistiques_de_sa_boutique(): void
    {
        $this->enable();
        $this->gemini('Pensez à réapprovisionner vos produits phares.');

        $this->signIn($this->makeVendor())->postJson('/api/ai/assistant/chat', ['question' => 'Comment vendre plus ?'])
            ->assertOk();

        $this->assertStringContainsString('ma_boutique_30_derniers_jours', $this->sentBody());
    }

    public function test_un_admin_voit_les_agregats_de_la_plateforme(): void
    {
        $this->enable();
        $this->gemini();

        $this->signIn($this->makeAdmin())->postJson('/api/ai/assistant/chat', ['question' => 'Résume le mois'])->assertOk();

        $this->assertStringContainsString('plateforme_30_derniers_jours', $this->sentBody());
    }

    public function test_un_livreur_voit_ses_courses_et_ses_gains(): void
    {
        $this->enable();
        $this->gemini();

        $this->signIn($this->makeDriver())->postJson('/api/ai/assistant/chat', ['question' => 'Combien ai-je gagné ?'])
            ->assertOk();

        $this->assertStringContainsString('mes_courses_30_derniers_jours', $this->sentBody());
    }

    /** Termine la session de test : la requête suivante arrive sans compte. */
    private function asGuest(): static
    {
        $this->app['auth']->forgetGuards();

        return $this;
    }

    public function test_un_visiteur_sans_compte_peut_poser_ses_questions(): void
    {
        $this->enable();
        $this->gemini('AStore relie les boutiques de Kinshasa à leurs clients.');

        $this->asGuest()->postJson('/api/ai/assistant/chat', ['question' => "Comment fonctionne AStore ?"])
            ->assertOk()
            ->assertJsonPath('answer', 'AStore relie les boutiques de Kinshasa à leurs clients.')
            ->assertJsonPath('remaining', 9);

        // Décodé : dans le JSON brut, les accents sont échappés (« connect\u00e9 »)
        $body = json_encode(json_decode($this->sentBody(), true), JSON_UNESCAPED_UNICODE);
        $this->assertStringContainsString('astore', $body);
        $this->assertStringContainsString('visiteur non connecté', $body);
        $this->assertStringNotContainsString('mes_dernieres_commandes', $body);
        $this->assertStringNotContainsString('plateforme_30_derniers_jours', $body);
        $this->assertStringNotContainsString('243813761498', $body);   // numéro du support retiré
        $this->assertStringNotContainsString('contact@astore.cd', $body);
    }

    public function test_un_visiteur_est_limite_par_adresse_ip(): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', [
            'features' => ['ai_assistant' => true], 'ai' => ['chat_per_guest_daily' => 2],
        ])->assertOk();
        $this->gemini();
        $this->asGuest();

        $ip = fn (string $address) => $this->withServerVariables(['REMOTE_ADDR' => $address]);
        $ip('10.0.0.1')->postJson('/api/ai/assistant/chat', ['question' => 'Question 1'])->assertOk()->assertJsonPath('remaining', 1);
        $ip('10.0.0.1')->postJson('/api/ai/assistant/chat', ['question' => 'Question 2'])->assertOk()->assertJsonPath('remaining', 0);
        $ip('10.0.0.1')->postJson('/api/ai/assistant/chat', ['question' => 'Question 3'])->assertStatus(429);

        // Un autre visiteur garde sa propre limite
        $ip('10.0.0.2')->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])->assertOk();
        $ip('10.0.0.2')->getJson('/api/ai/assistant')->assertOk()->assertJsonPath('remaining', 1)->assertJsonPath('dailyLimit', 2);
    }

    public function test_les_visiteurs_ont_un_plafond_commun_qui_preserve_les_comptes(): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', [
            'features' => ['ai_assistant' => true], 'ai' => ['chat_guest_daily_total' => 1],
        ])->assertOk();
        $this->gemini();
        $client = $this->makeUser(UserRole::Client);
        $this->asGuest();

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.1'])->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])->assertOk();
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.2'])->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])->assertStatus(429);

        // Une personne connectée n'est pas concernée par ce plafond
        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Où est ma commande ?'])->assertOk();
    }

    public function test_un_compte_desactive_est_traite_comme_un_visiteur(): void
    {
        $this->enable();
        $this->gemini();
        $client = $this->makeUser(UserRole::Client);
        $client->forceFill(['is_active' => false])->save();

        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Où est ma commande ?'])->assertOk();

        $this->assertStringNotContainsString('mes_dernieres_commandes', $this->sentBody());
    }

    public function test_la_limite_par_personne_et_par_jour_est_appliquee(): void
    {
        $this->enable(dailyLimit: 2);
        $this->gemini();
        $client = $this->makeUser(UserRole::Client);

        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Question 1'])->assertOk()->assertJsonPath('remaining', 1);
        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Question 2'])->assertOk()->assertJsonPath('remaining', 0);
        $this->signIn($client)->postJson('/api/ai/assistant/chat', ['question' => 'Question 3'])->assertStatus(429);

        // Une autre personne a encore sa propre limite
        $this->signIn($this->makeUser(UserRole::Client))->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])->assertOk();
    }

    public function test_une_panne_du_fournisseur_renvoie_une_erreur_propre(): void
    {
        $this->enable();
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response('panne', 500)]);

        $this->signIn($this->makeUser(UserRole::Client))->postJson('/api/ai/assistant/chat', ['question' => 'Bonjour'])
            ->assertStatus(503);
    }

    public function test_l_historique_est_limite_et_commence_par_la_personne(): void
    {
        $this->enable();
        $this->gemini();

        $history = [];
        for ($i = 1; $i <= 9; $i++) {
            $history[] = ['role' => $i % 2 ? 'assistant' : 'user', 'content' => "message {$i}"];
        }

        $this->signIn($this->makeUser(UserRole::Client))->postJson('/api/ai/assistant/chat', [
            'question' => 'Dernière question', 'history' => $history,
        ])->assertOk();

        $contents = json_decode($this->sentBody(), true)['contents'];
        $this->assertLessThanOrEqual(ChatAssistant::MAX_HISTORY + 1, count($contents));
        $this->assertSame('user', $contents[0]['role']);
        $this->assertSame('Dernière question', $contents[array_key_last($contents)]['parts'][0]['text']);
    }

    public function test_le_retrait_des_numeros_et_des_e_mails_est_systematique(): void
    {
        $assistant = app(ChatAssistant::class);

        $clean = $assistant->scrub('Appelez le +243 81 234 5678 ou écrivez à contact@astore.cd. Commande 42, total 35,00 USD.');

        $this->assertStringContainsString('[numéro]', $clean);
        $this->assertStringContainsString('[e-mail]', $clean);
        $this->assertStringContainsString('commande 42', mb_strtolower($clean));
        $this->assertStringContainsString('35,00 USD', $clean);
    }

    public function test_les_reglages_acceptent_la_limite_par_personne(): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['ai' => ['chat_per_user_daily' => 5]])
            ->assertOk();

        $this->assertSame(5, app(ChatAssistant::class)->limitPerDay());
    }
}
