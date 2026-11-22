<?php

namespace App\Sms;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * SMS via Twilio (couvre la RDC : Vodacom, Airtel, Orange, Africell).
 * .env : SMS_DRIVER=twilio, TWILIO_SID, TWILIO_TOKEN, et TWILIO_FROM (numéro Twilio) ou TWILIO_MESSAGING_SERVICE.
 */
class TwilioSmsGateway implements SmsGateway
{
    public function send(string $to, string $message): array
    {
        $sid   = (string) config('services.sms.twilio.sid');
        $token = (string) config('services.sms.twilio.token');
        throw_if($sid === '' || $token === '', new \RuntimeException('TWILIO_SID / TWILIO_TOKEN manquants dans .env'));

        $params = ['To' => '+' . ltrim($to, '+'), 'Body' => $message];
        $service = (string) config('services.sms.twilio.messaging_service');
        $service !== '' ? $params['MessagingServiceSid'] = $service : $params['From'] = (string) config('services.sms.twilio.from');

        try {
            $response = Http::asForm()->withBasicAuth($sid, $token)->connectTimeout(8)->timeout(20)
                ->post("https://api.twilio.com/2010-04-01/Accounts/{$sid}/Messages.json", $params);
        } catch (ConnectionException $e) {
            report($e);
            return ['id' => null, 'status' => 'failed', 'error' => 'network'];
        }

        if ($response->successful() && ! in_array($response->json('status'), ['failed', 'undelivered'], true)) {
            return ['id' => $response->json('sid'), 'status' => 'sent', 'error' => null];
        }

        Log::warning('SMS Twilio refusé', ['http' => $response->status(), 'code' => $response->json('code'), 'message' => $response->json('message')]);

        return ['id' => null, 'status' => 'failed', 'error' => (string) ($response->json('code') ?? $response->status())];
    }
}
