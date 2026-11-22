<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderPaymentStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class OrderDocumentController extends Controller
{
    /** Reçu : le client, le vendeur et l'admin (pas le livreur). */
    public function receipt(Request $request, Order $order)
    {
        $user = $request->user();

        abort_unless(
            $user->isAdmin() || (int) $user->id === (int) $order->client_id
                || ((int) $user->id === (int) $order->vendor_id && $order->payment_status !== OrderPaymentStatus::Unpaid),
            403
        );
        abort_if($order->payment_status === OrderPaymentStatus::Unpaid, 409, "La commande n'est pas encore payée.");

        $order->load(['items', 'client:id,name,phone', 'vendor.vendorProfile', 'checkout', 'driver:id,name', 'promoCode', 'statusHistory']);

        return Pdf::loadView('pdf.receipt', [
            'order'   => $order,
            'company' => app(\App\Services\PlatformSettings::class)->all()['company'],
        ])->download("recu-{$order->order_number}.pdf");
    }

    /** Photo de preuve : le client, le livreur et l'admin (pas le vendeur). */
    public function proofPhoto(Request $request, Order $order)
    {
        $user = $request->user();

        abort_unless(
            $user->isAdmin() || in_array((int) $user->id, [(int) $order->client_id, (int) $order->driver_id], true),
            403
        );

        $path = $order->delivery?->proof_photo_path;

        abort_unless($path && Storage::disk('local')->exists($path), 404, 'Aucune photo pour cette livraison.');

        return Storage::disk('local')->response($path);
    }
}