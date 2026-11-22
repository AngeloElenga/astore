<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\UserNotification;
use App\Services\Ai\ProductModerator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class AiFeaturesTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.ai.provider' => 'gemini', 'services.ai.fallback' => null, 'services.ai.text_provider' => 'gemini', 'services.ai.gemini.key' => 'test-key', 'services.ai.groq.key' => null]);
    }

    private function gemini(array $json): void
    {
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => json_encode($json)]]]]],
        ])]);
    }

    private function enable(string $feature): void
    {
        $this->signIn($this->makeAdmin())->putJson('/api/admin/settings', ['features' => [$feature => true]])->assertOk();
    }

    public function test_l_assistant_redige_une_fiche_et_ne_garde_que_des_valeurs_valides(): void
    {
        $this->enable('ai_product_assistant');
        $vendor   = $this->makeVendor();
        $category = Category::create(['name' => 'Mode', 'slug' => 'mode']);
        $category->attributeDefinitions()->create(['name' => 'Couleur', 'key' => 'couleur', 'type' => 'select', 'options' => ['Rouge', 'Bleu']]);
        $category->attributeDefinitions()->create(['name' => 'Matière', 'key' => 'matiere', 'type' => 'text']);

        $this->gemini([
            'name' => 'Robe en wax', 'description' => 'Une belle robe.', 'category' => 'Mode',
            'specs' => ['couleur' => 'bleu', 'matiere' => 'Coton', 'inventé' => 'x'], 'keywords' => ['robe', 'wax', 'liputa'],
        ]);

        $this->signIn($vendor)->postJson('/api/vendor/ai/product-draft', ['name' => 'robe wax', 'category_id' => $category->id])
            ->assertOk()
            ->assertJsonPath('name', 'Robe en wax')
            ->assertJsonPath('specs.couleur', 'Bleu')          // ramené à l'option exacte
            ->assertJsonPath('specs.matiere', 'Coton')
            ->assertJsonMissingPath('specs.inventé')            // clé inconnue écartée
            ->assertJsonPath('categoryId', $category->id);
    }

    public function test_l_assistant_est_ferme_tant_que_l_interrupteur_est_eteint(): void
    {
        $this->signIn($this->makeVendor())->postJson('/api/vendor/ai/product-draft', ['name' => 'robe'])->assertNotFound();
    }

    public function test_la_moderation_signale_sans_bloquer_par_defaut(): void
    {
        $admin   = $this->makeAdmin();
        $product = $this->makeProduct($this->makeVendor());

        $this->gemini(['verdict' => 'reject', 'category' => 'weapon', 'confidence' => 0.95, 'reason' => 'Arme à feu.']);
        app(ProductModerator::class)->review($product);

        $product->refresh();
        $this->assertSame('weapon', $product->ai_flag);
        $this->assertNull($product->blocked_at);   // l'équipe décide
        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'product.ai_flag')->exists());

        $this->signIn($admin)->getJson('/api/admin/products?status=ai_flagged')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.aiFlag.category', 'weapon');
        $this->postJson("/api/admin/products/{$product->id}/ai-clear")->assertOk();
        $this->assertNull($product->fresh()->ai_flag);
    }

    public function test_la_recherche_corrige_l_orthographe_sans_ia(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        $product->update(['name' => 'Sac de riz parfumé']);

        $this->getJson('/api/products?search=parfume%20sak')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('searchCorrection.source', 'spelling');
    }

    public function test_la_recherche_ia_comprend_le_lingala(): void
    {
        $this->enable('ai_search');
        $product = $this->makeProduct($this->makeVendor());
        $product->update(['name' => 'Poisson salé (makayabu)']);

        $this->gemini(['terms' => ['poisson', 'poisson frais']]);

        $this->getJson('/api/products?search=mbisi')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('searchCorrection.source', 'ai');
    }
}
