<?php

namespace Tests\Feature;

use App\Enums\Currency;
use App\Enums\LedgerAccount;
use App\Models\Payment;
use App\Models\UserNotification;
use App\Models\WhatsAppMessage;
use App\Services\LedgerService;
use App\Services\Notifier;
use App\Services\PaymentService;
use App\Services\WhatsAppService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsScenarios;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase, BuildsScenarios;

    private function flush(): void
    {
        app(WhatsAppService::class)->processPending();
    }

    public function test_une_nouvelle_commande_payee_previent_le_vendeur_sur_whatsapp(): void
    {
        $whatsapp = $this->fakeWhatsApp();

        [$order, $vendor] = $this->readyOrder(vendorOptIn: true);
        $this->flush();

        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'order.new')->exists());

        $sent = $whatsapp->sentTo('nouvelle_commande');
        $this->assertCount(1, $sent);
        $this->assertContains($order->order_number, $sent[0]['variables']);
    }

    public function test_sans_consentement_pas_de_whatsapp_mais_toujours_une_notification(): void
    {
        $whatsapp = $this->fakeWhatsApp();

        [, $vendor] = $this->readyOrder(vendorOptIn: false);
        $this->flush();

        $this->assertTrue(UserNotification::where('user_id', $vendor->id)->where('type', 'order.new')->exists());
        $this->assertCount(0, $whatsapp->sentTo('nouvelle_commande'));
        $this->assertSame(0, WhatsAppMessage::count());
    }

    public function test_le_depart_du_livreur_envoie_le_code_au_client(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        [$order] = $this->readyOrder(clientOptIn: true);

        $this->claimAndPickup($this->makeDriver(), $order);
        $this->flush();

        $sent = $whatsapp->sentTo('livreur_en_route');
        $this->assertCount(1, $sent);
        $this->assertContains($order->delivery_code, $sent[0]['variables']);
    }

    public function test_le_code_peut_etre_retire_du_message(): void
    {
        config(['whatsapp.client_code_in_message' => false]);
        $whatsapp = $this->fakeWhatsApp();
        [$order] = $this->readyOrder(clientOptIn: true);

        $this->claimAndPickup($this->makeDriver(), $order);
        $this->flush();

        $this->assertCount(0, $whatsapp->sentTo('livreur_en_route'));

        $sent = $whatsapp->sentTo('livreur_en_route_sans_code');
        $this->assertCount(1, $sent);
        $this->assertNotContains($order->delivery_code, $sent[0]['variables']);
    }

    public function test_l_arrivee_du_livreur_previent_le_client(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        [$order] = $this->readyOrder(clientOptIn: true);

        $deliveryId = $this->claimAndPickup($this->makeDriver(), $order);
        $this->postJson("/api/driver/deliveries/{$deliveryId}/arrived")->assertOk();
        $this->flush();

        $this->assertCount(1, $whatsapp->sentTo('livreur_arrive'));
    }

    public function test_l_avertissement_de_plafond_d_especes_n_est_envoye_qu_une_fois(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $driver   = $this->makeDriver(optIn: true);

        // 90 USD détenus pour un plafond de 100 USD : seuil de 80 % dépassé
        app(LedgerService::class)->add(LedgerAccount::DriverCash, $driver->id, Currency::Usd, 9000, 'cash_owed');

        $notifier = app(Notifier::class);
        $notifier->checkDriverCash($driver->id, Currency::Usd);
        $notifier->checkDriverCash($driver->id, Currency::Usd);
        $this->flush();

        $this->assertCount(1, $whatsapp->sentTo('plafond_especes'));
    }

    public function test_une_anomalie_de_paiement_previent_l_admin(): void
    {
        $whatsapp = $this->fakeWhatsApp();
        $admin    = $this->makeAdmin(optIn: true);

        $vendor  = $this->makeVendor();
        $product = $this->makeProduct($vendor);
        [$client, $address] = $this->makeClient();
        $this->checkout($client, $address, [['product_id' => $product->id, 'quantity' => 1]])->assertCreated();

        $payment = Payment::firstOrFail();
        app(PaymentService::class)->applyResult($payment->id, 'succeeded', '1.00', 'USD');
        $this->flush();

        $this->assertTrue(UserNotification::where('user_id', $admin->id)->where('type', 'payment.review')->exists());
        $this->assertCount(1, $whatsapp->sentTo('anomalie_paiement'));
    }
}