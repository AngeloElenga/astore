<?php

namespace Tests\Feature;

use App\Models\UserNotification;
use App\Models\VendorProfile;
use App\Support\HtmlSanitizer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class VendorVerificationTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    private function dossier(array $extra = []): array
    {
        return array_merge([
            'legal_name' => 'Ets Mbala SARL',
            'rccm_number' => 'CD/KNG/RCCM/24-B-01234',
            'tax_id' => '01-A1234-N12345B',
            'id_type' => 'carte_electeur',
            'id_number' => 'ID123456789',
            'id_front' => UploadedFile::fake()->create('piece.pdf', 300, 'application/pdf'),
            'address_proof' => UploadedFile::fake()->create('facture.pdf', 200, 'application/pdf'),
        ], $extra);
    }

    public function test_dossier_officiel_examen_et_badge(): void
    {
        Storage::fake('local');
        config(['astore.features.vendor_kyb' => true]);
        $vendor = $this->makeVendor();
        $admin = $this->makeAdmin();

        // Mauvais format refusé
        $this->signIn($vendor)->post('/api/vendor/verification', $this->dossier([
            'id_front' => UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload'),
        ]), ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('id_front');

        $this->post('/api/vendor/verification', $this->dossier(), ['Accept' => 'application/json'])->assertOk()
            ->assertJsonPath('status', 'pending')->assertJsonPath('rccmNumber', str_repeat('•', 18).'1234');

        // Numéros chiffrés dans la base
        $raw = DB::table('vendor_profiles')->where('user_id', $vendor->id)->first();
        $this->assertStringNotContainsString('01234', (string) $raw->rccm_number);
        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'kyb.submitted')->exists());

        // L'équipe voit les numéros et ouvre le document par un lien signé
        $dossier = $this->signIn($admin)->getJson("/api/admin/verifications/{$vendor->id}")->assertOk()
            ->assertJsonPath('rccmNumber', 'CD/KNG/RCCM/24-B-01234')->json();
        $url = collect($dossier['documents'])->firstWhere('key', 'id_front')['url'];
        $this->get('/api'.$url)->assertOk();
        $this->get('/api'.preg_replace('/signature=[^&]+/', 'signature=faux', $url))->assertForbidden();

        $this->postJson("/api/admin/verifications/{$vendor->id}/approve")->assertOk()->assertJsonPath('tier', 'official');
        $this->getJson("/api/vendors/{$vendor->id}")->assertOk()->assertJsonPath('verification', 'official');

        // Un autre vendeur ne peut pas reprendre le même RCCM
        $other = $this->makeVendor();
        $this->signIn($other)->post('/api/vendor/verification', $this->dossier(), ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('rccm_number');
    }

    public function test_palier_simplifie_position_confirmee_avant_validation(): void
    {
        config(['astore.features.vendor_kyb' => true]);
        $vendor = $this->makeVendor(validated: false);
        $admin = $this->makeAdmin();

        $this->signIn($admin)->patchJson("/api/admin/users/{$vendor->id}", ['is_validated' => true])
            ->assertStatus(422)->assertJsonValidationErrors('is_validated');

        // Trop loin de la boutique, puis sur place
        $this->signIn($vendor)->postJson('/api/vendor/verification/location', ['latitude' => -4.40, 'longitude' => 15.30, 'accuracy' => 20])->assertStatus(422);
        $this->postJson('/api/vendor/verification/location', ['latitude' => -4.3218, 'longitude' => 15.3070, 'accuracy' => 20])
            ->assertOk()->assertJsonPath('locationConfirmed', true);

        $this->signIn($admin)->patchJson("/api/admin/users/{$vendor->id}", ['is_validated' => true])->assertOk();
        $this->assertSame('simplified', VendorProfile::where('user_id', $vendor->id)->value('verification_tier'));
    }

    public function test_le_texte_des_documents_legaux_est_nettoye(): void
    {
        $html = HtmlSanitizer::clean('<h2 onclick="x()">Article 1</h2><p style="color:#dc2626;position:fixed">Texte <strong>gras</strong></p><script>alert(1)</script><a href="javascript:alert(1)">lien</a><img src=x onerror=alert(1)>');
        $this->assertSame('<h2>Article 1</h2><p style="color: #dc2626">Texte <strong>gras</strong></p><a>lien</a>', $html);
        $this->assertSame('<p>Ligne 1<br>Ligne 2</p><p>Paragraphe 2</p>', HtmlSanitizer::clean("Ligne 1\nLigne 2\n\nParagraphe 2"));

        $content = str_repeat('<p>Article <em>important</em> du règlement.</p>', 3).'<script>alert(1)</script>';
        $this->signIn($this->makeAdmin())->postJson('/api/admin/legal', ['type' => 'privacy', 'content' => $content])->assertCreated();
        $this->getJson('/api/legal/privacy')->assertOk()
            ->assertJsonPath('html', str_repeat('<p>Article <em>important</em> du règlement.</p>', 3));
    }
}
