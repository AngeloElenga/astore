<?php

namespace Tests\Feature;

use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\UserNotification;
use App\Models\VendorStaff;
use App\Services\PlatformSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function enable(array $extra = []): void
    {
        app(PlatformSettings::class)->update(['features' => array_merge([
            'chat_shop' => true, 'chat_admin' => true, 'chat_vendor_team' => true, 'chat_mask_contacts' => true, 'vendor_staff' => true,
        ], $extra)]);
    }

    public function test_client_et_boutique_discutent_coordonnees_masquees_et_employe_repond(): void
    {
        $this->enable();
        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client] = $this->makeClient();
        [$employee] = $this->makeClient();
        VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $employee->id, 'role' => 'manager']);

        $id = $this->signIn($client)->postJson('/api/chat/shop', ['vendor_id' => $vendor->id])->assertOk()->json('id');
        $this->postJson("/api/chat/conversations/{$id}/messages", [
            'body' => 'Disponible en bleu ? Appelez-moi au 081 234 56 78 ou moi@mail.com', 'product_id' => $product->id,
        ])->assertCreated()->assertJsonPath('masked', true)->assertJsonPath('product.id', $product->id);

        $this->assertStringNotContainsString('081', ChatMessage::firstOrFail()->body);
        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'chat.message')->exists());
        $this->assertTrue(UserNotification::where('user_id', $employee->id)->where('type', 'chat.message')->exists());

        // L'employé voit la discussion avec 1 non lu, et répond au nom de la boutique
        $this->signIn($employee)->getJson('/api/chat/conversations')->assertOk()
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.unread', 1);
        $this->postJson("/api/chat/conversations/{$id}/messages", ['body' => 'Oui, en stock !'])->assertCreated();

        // Le client voit le nom de la boutique, pas celui de l'employé
        $this->signIn($client)->getJson("/api/chat/conversations/{$id}/messages")->assertOk()
            ->assertJsonPath('data.1.sender', 'Boutique Test')->assertJsonPath('data.1.mine', false);

        // Un inconnu n'a pas accès
        [$stranger] = $this->makeClient();
        $this->signIn($stranger)->getJson("/api/chat/conversations/{$id}/messages")->assertNotFound();
        $this->postJson("/api/chat/conversations/{$id}/messages", ['body' => 'Coucou'])->assertForbidden();
    }

    public function test_salon_et_messages_directs_entre_admins_et_dans_l_equipe_boutique(): void
    {
        $this->enable();
        $a = $this->makeAdmin();
        $b = $this->makeAdmin();

        $group = $this->signIn($a)->getJson('/api/chat/conversations')->assertOk()->json('data.0');
        $this->assertSame('admin_group', $group['type']);
        $this->postJson("/api/chat/conversations/{$group['id']}/messages", ['body' => 'Réunion à 10 h'])->assertCreated();
        $this->signIn($b)->getJson('/api/chat/unread')->assertOk()->assertJsonPath('count', 1);

        $direct = $this->postJson('/api/chat/direct', ['user_id' => $a->id])->assertOk()->json('id');
        $this->postJson("/api/chat/conversations/{$direct}/messages", ['body' => 'Tu as vu le paiement à examiner ?'])->assertCreated();

        // Boutique : le propriétaire et son employé ont un salon ; un vendeur extérieur ne peut pas écrire en direct
        $vendor = $this->makeVendor();
        [$employee] = $this->makeClient();
        VendorStaff::create(['vendor_id' => $vendor->id, 'user_id' => $employee->id, 'role' => 'preparer']);

        $team = collect($this->signIn($vendor)->getJson('/api/chat/conversations')->json('data'))->firstWhere('type', 'vendor_group');
        $this->assertNotNull($team);
        $this->postJson("/api/chat/conversations/{$team['id']}/messages", ['body' => 'Commande 12 à préparer'])->assertCreated();
        $this->signIn($employee)->getJson("/api/chat/conversations/{$team['id']}/messages")->assertOk()->assertJsonCount(1, 'data');

        $this->signIn($this->makeVendor())->postJson('/api/chat/direct', ['user_id' => $employee->id])->assertForbidden();
        $this->signIn($vendor)->postJson('/api/chat/direct', ['user_id' => $a->id])->assertForbidden();
    }

    public function test_interrupteurs_et_signalement(): void
    {
        $this->enable(['chat_shop' => false]);
        $admin  = $this->makeAdmin();
        $vendor = $this->makeVendor();
        [$client] = $this->makeClient();
        $this->signIn($client)->postJson('/api/chat/shop', ['vendor_id' => $vendor->id])->assertNotFound();

        $this->enable();
        $id = $this->postJson('/api/chat/shop', ['vendor_id' => $vendor->id])->json('id');
        $this->postJson("/api/chat/conversations/{$id}/messages", ['body' => 'Bonjour'])->assertCreated();
        $this->postJson("/api/chat/conversations/{$id}/report", ['reason' => 'Me demande de payer hors AStore'])->assertOk();

        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'chat.reported')->exists());
        $this->signIn($admin)->getJson('/api/admin/chat/reported')->assertOk()->assertJsonPath('data.0.id', $id);
        // L'admin lit pour modérer, sans pouvoir écrire à la place des autres
        $this->getJson("/api/chat/conversations/{$id}/messages")->assertOk()->assertJsonPath('conversation.canWrite', false);
        $this->postJson("/api/chat/conversations/{$id}/messages", ['body' => 'x'])->assertForbidden();
        $this->assertSame(1, Conversation::whereNotNull('reported_at')->count());
    }
}
