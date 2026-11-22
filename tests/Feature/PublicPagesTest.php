<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PublicPagesTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_les_informations_publiques_suivent_les_parametres(): void
    {
        $this->getJson('/api/public/info')
            ->assertOk()
            ->assertJsonPath('company.name', 'AStore')
            ->assertJsonPath('rules.vendorCommission', fn ($v) => (float) $v === 5.0)
            ->assertJsonPath('stats', null);   // chiffres non publiés par défaut

        $admin = $this->makeAdmin();
        $this->signIn($admin)->putJson('/api/admin/settings', [
            'company'  => ['phone' => '+243 999 000 111', 'stats_min' => 1],
            'features' => ['public_stats' => true],
        ])->assertOk();

        $this->makeVendor();

        $this->getJson('/api/public/info')
            ->assertOk()
            ->assertJsonPath('company.phone', '243999000111')
            ->assertJsonPath('stats.vendors', 1)
            ->assertJsonPath('stats.drivers', null);   // sous le seuil : pas publié
    }

    public function test_un_message_de_contact_arrive_chez_l_admin(): void
    {
        $admin = $this->makeAdmin();

        $this->postJson('/api/contact', [
            'name' => 'Mireille', 'phone' => '0812345678', 'subject' => 'vendeur',
            'message' => 'Je voudrais ouvrir ma boutique de pagnes.',
        ])->assertCreated();

        $message = ContactMessage::firstOrFail();
        $this->assertSame('243812345678', $message->phone);
        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'contact.new')->exists());

        $this->signIn($admin)->patchJson("/api/admin/contact-messages/{$message->id}", ['status' => 'handled', 'adminNote' => 'Rappelée'])
            ->assertOk()->assertJsonPath('status', 'handled');
    }

    public function test_il_faut_un_moyen_de_repondre_et_les_robots_sont_ignores(): void
    {
        $this->postJson('/api/contact', ['name' => 'Jean', 'subject' => 'autre', 'message' => 'Bonjour, une question.'])
            ->assertStatus(422)->assertJsonValidationErrors(['email', 'phone']);

        $this->postJson('/api/contact', ['name' => 'Bot', 'subject' => 'autre', 'message' => 'spam spam spam', 'website' => 'http://x'])
            ->assertCreated();
        $this->assertSame(0, ContactMessage::count());
    }
}
