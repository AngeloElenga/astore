<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Models\WhatsAppMessage;
use Illuminate\Http\Request;

class WhatsAppWebhookController extends Controller
{
    public function verify(Request $request)
    {
        $expected = (string) config('whatsapp.verify_token');

        abort_unless(
            $expected !== ''
                && $request->query('hub_mode') === 'subscribe'
                && hash_equals($expected, (string) $request->query('hub_verify_token')),
            403
        );

        return response((string) $request->query('hub_challenge'), 200)->header('Content-Type', 'text/plain');
    }

    public function handle(Request $request)
    {
        $secret = (string) config('whatsapp.app_secret');

        abort_if($secret === '', 500, 'Webhook non configuré.');

        $expected = 'sha256=' . hash_hmac('sha256', $request->getContent(), $secret);

        abort_unless(hash_equals($expected, (string) $request->header('X-Hub-Signature-256')), 403, 'Signature invalide.');

        foreach ((array) $request->input('entry', []) as $entry) {
            foreach ((array) data_get($entry, 'changes', []) as $change) {
                foreach ((array) data_get($change, 'value.statuses', []) as $status) {
                    $this->applyStatus($status);
                }
            }
        }

        return response()->json(['ok' => true]);
    }

    private function applyStatus(array $status): void
    {
        $message = WhatsAppMessage::where('provider_message_id', $status['id'] ?? '')->first();

        if (! $message || $message->status === 'read') {
            return;
        }

        $new = $status['status'] ?? null;

        if ($new === 'failed') {
            $message->update(['status' => 'failed', 'error' => data_get($status, 'errors.0.title', 'failed')]);
        } elseif (in_array($new, ['delivered', 'read'], true)) {
            $message->update(['status' => $new]);
        }
    }
}