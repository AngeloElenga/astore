<?php

namespace App\Http\Controllers\Api\Webhooks;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Payout;
use App\Payments\PaymentGateway;
use App\Services\PaymentService;
use App\Services\PayoutService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Rappels pawaPay (à déclarer dans le tableau de bord pawaPay) :
 *   Dépôts  → https://VOTRE-API/api/webhooks/pawapay/deposits
 *   Envois  → https://VOTRE-API/api/webhooks/pawapay/payouts
 *   Remboursements → https://VOTRE-API/api/webhooks/pawapay/refunds
 *
 * Sécurité : le contenu du rappel n'est jamais cru. On en lit seulement l'identifiant, puis on
 * demande le statut à pawaPay avec notre clé. Un faux rappel ne peut donc rien valider.
 */
class PawaPayWebhookController extends Controller
{
    public function handle(Request $request, string $kind, PaymentGateway $gateway, PaymentService $payments, PayoutService $payouts)
    {
        abort_unless($gateway->name() === 'pawapay', 404);

        $allowed = (array) config('payment.pawapay.callback_ips', []);
        if ($allowed && ! in_array($request->ip(), $allowed, true)) {
            Log::warning('Rappel pawaPay depuis une adresse inconnue', ['ip' => $request->ip()]);
            abort(403);
        }

        $id = (string) $request->input(match ($kind) {
            'deposits' => 'depositId',
            'payouts'  => 'payoutId',
            default    => 'refundId',
        });

        if ($kind === 'deposits' && ($payment = Payment::find($id))) {
            $payments->syncWithGateway($payment);
        } elseif ($kind === 'payouts' && ($payout = Payout::find($id))) {
            if ($check = $gateway->checkPayout($payout)) {
                $payouts->applyGatewayResult($payout, $check);
            }
        } else {
            Log::info('Rappel pawaPay ignoré', ['kind' => $kind, 'id' => $id]);
        }

        // Toujours 200 : sinon pawaPay renvoie le même rappel en boucle
        return response()->json(['ok' => true]);
    }
}
