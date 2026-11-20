@php
    $fmt = fn ($amount, $currency) => $currency === 'CDF'
        ? number_format((float) $amount, 0, ',', ' ') . ' FC'
        : number_format((float) $amount, 2, ',', ' ') . ' USD';
    $cur      = $order->currency->value;
    $pay      = $order->payment_currency?->value ?? $cur;
    $method   = $order->checkout?->payment_method?->value === 'cash' ? 'Espèces à la livraison' : 'Mobile money';
    $shop     = $order->vendor->vendorProfile?->business_name ?? $order->vendor->name;
@endphp
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
    body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #222; }
    h1 { font-size: 20px; margin: 0; }
    .muted { color: #777; }
    .row { width: 100%; margin-top: 16px; }
    .col { display: inline-block; width: 48%; vertical-align: top; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { padding: 6px; border-bottom: 1px solid #ddd; text-align: left; }
    td.num, th.num { text-align: right; }
    .total td { font-weight: bold; border-top: 2px solid #222; }
</style>
</head>
<body>
    <h1>AStore</h1>
    <div class="muted">Reçu de commande</div>

    <div class="row">
        <div class="col">
            <strong>Commande</strong> {{ $order->order_number }}<br>
            <strong>Date</strong> {{ $order->created_at->timezone(config('app.timezone'))->format('d/m/Y H:i') }}<br>
            <strong>Paiement</strong> {{ $method }}
        </div>
        <div class="col">
            <strong>Client</strong> {{ $order->client->name }}<br>
            <strong>Boutique</strong> {{ $shop }}<br>
            <strong>Livraison</strong> {{ $order->delivery_street }}, {{ $order->delivery_city }}
        </div>
    </div>

    <table>
        <thead>
            <tr><th>Article</th><th class="num">Qté</th><th class="num">Prix</th><th class="num">Total</th></tr>
        </thead>
        <tbody>
            @foreach ($order->items as $item)
                <tr>
                    <td>{{ $item->product_name }}@if($item->variant_label)<br><small>{{ $item->variant_label }}</small>@endif</td>
                    <td class="num">{{ $item->quantity }}</td>
                    <td class="num">{{ $fmt($item->unit_price, $cur) }}</td>
                    <td class="num">{{ $fmt($item->total, $cur) }}</td>
                </tr>
            @endforeach
            <tr><td colspan="3">Sous-total</td><td class="num">{{ $fmt($order->subtotal, $cur) }}</td></tr>
            <tr><td colspan="3">Livraison</td><td class="num">{{ $fmt($order->delivery_fee, $cur) }}</td></tr>
            <tr><td colspan="3">Frais de service</td><td class="num">{{ $fmt($order->service_fee, $cur) }}</td></tr>
            <tr class="total"><td colspan="3">Total</td><td class="num">{{ $fmt($order->total, $cur) }}</td></tr>
        </tbody>
    </table>

    @if ($pay !== $cur && $order->charge_amount !== null)
        <p>Payé en {{ $pay }} : <strong>{{ $fmt($order->charge_amount, $pay) }}</strong>
           (taux : 1 USD = {{ number_format((float) $order->fx_rate, 0, ',', ' ') }} FC).</p>
    @endif

    @if ((float) $order->refunded_amount > 0)
        <p>Remboursé : {{ $fmt($order->refunded_amount, $pay) }}</p>
    @endif

    <p class="muted">Ce reçu confirme votre commande sur AStore. Il ne remplace pas une facture officielle.</p>
</body>
</html>