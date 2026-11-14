<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Mail\OrderReceiptMail;
use App\Mail\VendorSalesReportMail;
use App\Mail\VerificationCodeMail;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class VerificationChannelsTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    public function test_le_code_part_sur_whatsapp_par_defaut_et_par_sms_sur_demande(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $sms      = $this->fakeSms();
        $user     = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk()->assertJsonPath('channel', 'whatsapp');
        $this->assertCount(1, $whatsapp->otps);
        $this->assertCount(0, $sms->messages);

        $this->travel(2)->minutes();
        $this->postJson('/api/me/phone/verification', ['channel' => 'sms'])->assertOk()->assertJsonPath('channel', 'sms');

        $this->postJson('/api/me/phone/verify', ['code' => $sms->lastCode()])->assertOk();
    }

    public function test_si_whatsapp_refuse_le_sms_prend_le_relais(): void
    {
        $sms  = $this->fakeSms();
        $user = $this->makeUser(UserRole::Client, verified: false);
        $user->forceFill(['phone' => '243810000000'])->save();   // le faux WhatsApp refuse les numéros en 0000

        $this->signIn($user)->postJson('/api/me/phone/verification')->assertOk()->assertJsonPath('channel', 'sms');
        $this->assertCount(1, $sms->messages);
    }

    public function test_le_plafond_quotidien_de_sms_protege_contre_la_fraude(): void
    {
        $this->fakeSms();
        config(['astore.otp.daily_sms_cap' => 1]);

        $first  = $this->makeUser(UserRole::Client, verified: false);
        $second = $this->makeUser(UserRole::Client, verified: false);

        $this->signIn($first)->postJson('/api/me/phone/verification', ['channel' => 'sms'])->assertOk();
        $this->signIn($second)->postJson('/api/me/phone/verification', ['channel' => 'sms'])->assertStatus(503);
    }

    public function test_connexion_rapide_par_code(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $this->makeUser(UserRole::Client);
        $login = ['phone' => '243812345678'];

        $this->postJson('/api/auth/otp/request', ['phone' => '+243 81 234 5678'])->assertOk();
        $code = $whatsapp->lastOtp();

        $this->postJson('/api/auth/otp/login', $login + ['code' => $code === '000000' ? '111111' : '000000'])->assertStatus(422);
        $this->postJson('/api/auth/otp/login', $login + ['code' => $code])->assertOk()->assertJsonStructure(['user', 'token']);
        $this->postJson('/api/auth/otp/login', $login + ['code' => $code])->assertStatus(422);   // un code ne sert qu'une fois
    }

    public function test_un_admin_ne_peut_pas_se_connecter_par_code(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $this->makeAdmin();

        $this->postJson('/api/auth/otp/request', ['phone' => '243812345678'])->assertOk();

        $this->assertCount(0, $whatsapp->otps);
    }

    public function test_verification_de_l_email_par_code(): void
    {
        $user = $this->makeUser(UserRole::Client);
        $user->forceFill(['email_verified_at' => null])->save();

        $this->signIn($user)->postJson('/api/me/email/verification')->assertOk();

        $code = null;
        Mail::assertSent(VerificationCodeMail::class, function (VerificationCodeMail $mail) use (&$code, $user) {
            $code = $mail->code;

            return $mail->hasTo($user->email);
        });

        $this->postJson('/api/me/email/verify', ['code' => $code === '000000' ? '111111' : '000000'])->assertStatus(422);
        $this->postJson('/api/me/email/verify', ['code' => $code])->assertOk();

        $this->getJson('/api/me')->assertJsonPath('emailVerified', true);
    }

    public function test_changer_d_email_exige_le_mot_de_passe_et_annule_la_verification(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->signIn($user)->patchJson('/api/me/email', ['email' => 'nouveau@test.local'])->assertStatus(422);

        $this->patchJson('/api/me/email', ['email' => 'nouveau@test.local', 'current_password' => 'Password123'])
            ->assertOk()
            ->assertJsonPath('emailVerified', false);

        Mail::assertSent(VerificationCodeMail::class, fn ($mail) => $mail->hasTo('nouveau@test.local'));
    }

    public function test_mot_de_passe_oublie_par_email(): void
    {
        $user = $this->makeUser(UserRole::Client);

        $this->postJson('/api/auth/forgot-password', ['email' => strtoupper($user->email)])->assertOk();

        $code = null;
        Mail::assertSent(VerificationCodeMail::class, function ($mail) use (&$code) {
            $code = $mail->code;

            return $mail->purpose === 'reset';
        });

        $this->postJson('/api/auth/reset-password', [
            'email' => $user->email, 'code' => $code, 'password' => 'NouveauMotDePasse1', 'password_confirmation' => 'NouveauMotDePasse1',
        ])->assertOk();

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'NouveauMotDePasse1'])->assertOk();
    }

    public function test_un_vendeur_ne_peut_etre_valide_sans_email_verifie(): void
    {
        $admin  = $this->makeAdmin();
        $vendor = $this->makeVendor(validated: false);
        $vendor->forceFill(['email_verified_at' => null])->save();

        $this->signIn($admin)->patchJson("/api/admin/users/{$vendor->id}", ['is_validated' => true])->assertStatus(422);

        $vendor->forceFill(['email_verified_at' => now()])->save();
        $this->patchJson("/api/admin/users/{$vendor->id}", ['is_validated' => true])->assertOk();
    }

    public function test_le_client_recoit_son_recu_par_email_seulement_si_son_adresse_est_verifiee(): void
    {
        [, , $client] = $this->readyOrder();

        Mail::assertSent(OrderReceiptMail::class, fn ($mail) => $mail->hasTo($client->email));
    }

    public function test_pas_de_recu_vers_une_adresse_non_verifiee(): void
    {
        $product = $this->makeProduct($this->makeVendor());
        [$client, $address] = $this->makeClient();
        $client->forceFill(['email_verified_at' => null])->save();

        $checkoutId = $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated()->json('id');
        $this->payCheckout($checkoutId);

        Mail::assertNotSent(OrderReceiptMail::class);
    }

    public function test_le_recu_contient_la_commande_et_le_pdf(): void
    {
        [$order] = $this->readyOrder();
        $mail = new OrderReceiptMail(Order::with(['items', 'client', 'vendor.vendorProfile', 'checkout'])->findOrFail($order->id));

        $this->assertStringContainsString($order->order_number, $mail->render());
        $this->assertCount(1, $mail->attachments());
    }

    public function test_le_vendeur_recoit_son_rapport_de_ventes(): void
    {
        [$order, $vendor] = $this->readyOrder();
        $this->confirmDelivery($this->claimAndPickup($this->makeDriver(), $order), $order);

        $this->artisan('reports:vendor-sales')->assertSuccessful();

        Mail::assertSent(VendorSalesReportMail::class, fn ($mail) => $mail->hasTo($vendor->email));
    }
}

