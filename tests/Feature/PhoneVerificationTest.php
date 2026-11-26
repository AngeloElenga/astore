<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\PhoneVerificationCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class PhoneVerificationTest extends TestCase
{
    use BuildsScenarios, RefreshDatabase;

    public function test_le_code_est_envoye_puis_valide(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $user = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk();

        $this->assertCount(1, $whatsapp->otps);
        $this->assertSame(6, strlen($whatsapp->lastOtp()));

        $this->postJson('/api/me/phone/verify', ['code' => $whatsapp->lastOtp()])->assertOk();

        $this->assertNotNull($user->fresh()->phone_verified_at);
    }

    public function test_un_mauvais_code_est_refuse_puis_le_code_est_invalide_apres_5_essais(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $user = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk();
        $wrong = $whatsapp->lastOtp() === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/me/phone/verify', ['code' => $wrong])->assertStatus(422);
        }

        // Même le bon code ne passe plus
        $this->postJson('/api/me/phone/verify', ['code' => $whatsapp->lastOtp()])->assertStatus(422);
        $this->assertNull($user->fresh()->phone_verified_at);
    }

    public function test_un_code_expire_est_refuse(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $user = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk();
        PhoneVerificationCode::query()->update(['expires_at' => now()->subMinute()]);

        $this->postJson('/api/me/phone/verify', ['code' => $whatsapp->lastOtp()])->assertStatus(422);
    }

    public function test_on_ne_peut_pas_redemander_un_code_toutes_les_secondes(): void
    {
        $this->fakeWhatsApp();
        $user = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk();
        $this->postJson('/api/me/phone/verification')->assertStatus(429);
    }

    public function test_un_numero_deja_verifie_sur_un_autre_compte_est_refuse(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $this->makeUser(UserRole::Client);                                   // même numéro, déjà vérifié
        $second = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($second)->postJson('/api/me/phone/verification')->assertOk();

        $this->postJson('/api/me/phone/verify', ['code' => $whatsapp->lastOtp()])->assertStatus(409);
    }

    public function test_un_client_non_verifie_ne_peut_pas_valider_un_panier(): void
    {
        $vendor = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient(verified: false);

        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])
            ->assertForbidden()
            ->assertJsonPath('code', 'phone_not_verified');
    }

    public function test_changer_de_numero_annule_la_verification(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->signIn($user)->patchJson('/api/me/phone', ['phone' => '+243 99 111 2222'])
            ->assertOk()
            ->assertJsonPath('phoneVerified', false);

        $this->assertNull($user->fresh()->phone_verified_at);
    }
}
