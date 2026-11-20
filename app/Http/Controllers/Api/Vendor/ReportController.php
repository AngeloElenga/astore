<?php

namespace App\Http\Controllers\Api\Vendor;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReportController extends Controller
{
    private const STATUS = [
        'en_attente' => 'En attente', 'acceptee' => 'Acceptée', 'en_preparation' => 'En préparation',
        'prete' => 'Prête', 'en_livraison' => 'En livraison', 'livree' => 'Livrée', 'annulee' => 'Annulée',
    ];

    /** Export des ventes en CSV (s'ouvre dans Excel), une ligne par commande. */
    public function sales(Request $request)
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to'   => ['required', 'date', 'after_or_equal:from'],
        ]);

        $from = Carbon::parse($data['from'])->startOfDay();
        $to   = Carbon::parse($data['to'])->endOfDay();

        abort_if($from->diffInDays($to) > 366, 422, 'La période ne peut pas dépasser un an.');

        $orders = Order::query()
            ->where('vendor_id', $request->user()->id)
            ->settled()
            ->whereBetween('created_at', [$from, $to])
            ->with('items')
            ->orderBy('created_at');

        $money = fn ($value) => number_format((float) $value, 2, ',', '');

        return response()->streamDownload(function () use ($orders, $money) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");   // pour qu'Excel lise correctement les accents

            fputcsv($out, ['Date', 'Commande', 'Statut', 'Articles', 'Devise', 'Montant des articles', 'Commission', 'Net pour vous'], ';');

            $orders->chunk(200, function ($chunk) use ($out, $money) {
                foreach ($chunk as $order) {
                    // Seules les commandes livrées rapportent de l'argent au vendeur
                    $delivered = $order->status === OrderStatus::Livree;

                    fputcsv($out, [
                        $order->created_at->format('d/m/Y H:i'),
                        $order->order_number,
                        self::STATUS[$order->status->value] ?? $order->status->value,
                        $order->items->map(fn ($i) => "{$i->quantity} x {$i->product_name}" . ($i->variant_label ? " ({$i->variant_label})" : ''))->implode(', '),
                        $order->currency->value,
                        $money($order->subtotal),
                        $money($delivered ? $order->commission_amount : 0),
                        $money($delivered ? $order->subtotal - $order->commission_amount : 0),
                    ], ';');
                }
            });

            fclose($out);
        }, "ventes-{$from->format('Y-m-d')}-au-{$to->format('Y-m-d')}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}