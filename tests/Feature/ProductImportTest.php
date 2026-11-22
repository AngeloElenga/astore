<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ProductImportTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function csv(string $content): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('produits.csv', $content);
    }

    public function test_apercu_puis_import_creation_et_mise_a_jour(): void
    {
        $vendor   = $this->makeVendor();
        $existing = $this->makeProduct($vendor, 20);
        $category = Category::firstOrFail();

        $file = fn () => $this->csv(implode("\n", [
            'ID AStore;Nom;Description;Catégorie;Prix;Devise;Stock;Prix promo;Mots-clés;Actif (oui/non)',
            ";Sac en cuir;Sac à main en cuir véritable;{$category->name};45,50;USD;7;;sac, cuir;non",
            "{$existing->id};;;;18;;3;;;",
            ";Sans prix;Description;{$category->name};;USD;2;;;",
            "9999;Pas à moi;x;{$category->name};5;USD;1;;;",
        ]));

        // Aperçu : rien n'est enregistré
        $this->signIn($vendor)->post('/api/vendor/products/import', ['file' => $file()], ['Accept' => 'application/json'])->assertOk()
            ->assertJsonPath('created', 1)->assertJsonPath('updated', 1)->assertJsonPath('invalid', 2)
            ->assertJsonPath('rows.2.errors.0', 'Prix manquant.');
        $this->assertSame(1, Product::count());

        // Validation : les lignes correctes sont enregistrées
        $this->post('/api/vendor/products/import', ['file' => $file(), 'confirm' => 1], ['Accept' => 'application/json'])->assertOk();
        $new = Product::where('name', 'Sac en cuir')->firstOrFail();
        $this->assertEquals(45.5, (float) $new->price);
        $this->assertFalse($new->is_active);   // brouillon : à compléter par des photos
        $this->assertSame((int) $vendor->id, (int) $new->vendor_id);
        $this->assertEquals(18, (float) $existing->fresh()->price);
        $this->assertSame(3, $existing->fresh()->stock);
    }

    public function test_modele_et_export_excel(): void
    {
        $vendor = $this->makeVendor();
        $this->makeProduct($vendor);

        $this->signIn($vendor)->get('/api/vendor/products/import/template')->assertOk()
            ->assertDownload('modele-produits-astore.xlsx');
        $this->get('/api/vendor/products/export')->assertOk();
    }
}
