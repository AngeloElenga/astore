@php
    $fmt = fn ($amount, $currency) => $currency === 'CDF'
        ? number_format((float) $amount, 0, ',', ' ') . ' FC'
        : number_format((float) $amount, 2, ',', ' ') . ' USD';
    $tz       = 'Africa/Kinshasa';
    $cur      = $order->currency->value;
    $pay      = $order->payment_currency?->value ?? $cur;
    $cash     = $order->checkout?->payment_method?->value === 'cash';
    $method   = $cash ? 'Espèces à la livraison' : 'Mobile money';
    $profile  = $order->vendor->vendorProfile;
    $shop     = $profile?->business_name ?? $order->vendor->name;
    $discount = (float) $order->discount_amount;
    $original = (float) $order->items->sum(fn ($i) => (float) $i->total);
    $delivered = $order->statusHistory->firstWhere('status', \App\Enums\OrderStatus::Livree);
    $digits   = fn ($v) => $v ? preg_replace('/\D/', '', (string) $v) : null;
    $phone    = $digits($company['phone'] ?? null);

    [$stampText, $stampClass] = match (true) {
        $order->payment_status === \App\Enums\OrderPaymentStatus::Refunded => ['REMBOURSÉE', 'stamp-grey'],
        $order->status === \App\Enums\OrderStatus::Annulee                 => ['ANNULÉE', 'stamp-grey'],
        $order->payment_status === \App\Enums\OrderPaymentStatus::Paid     => ['PAYÉE', 'stamp-green'],
        $order->status === \App\Enums\OrderStatus::Livree                  => ['PAYÉE', 'stamp-green'],   // espèces encaissées à la livraison
        default                                                 => ['À PAYER À LA LIVRAISON', 'stamp-orange'],
    };

    $statusLabel = [
        'en_attente' => 'En attente', 'acceptee' => 'Acceptée', 'en_preparation' => 'En préparation',
        'prete' => 'Prête', 'en_livraison' => 'En livraison', 'livree' => 'Livrée', 'annulee' => 'Annulée',
    ][$order->status->value] ?? $order->status->value;
@endphp
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 28px 32px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1f2430; }
    .brand { color: #c8301f; font-size: 22px; font-weight: bold; margin: 0; }
    .muted { color: #6b7280; }
    .small { font-size: 9.5px; }
    .header { width: 100%; border-bottom: 2px solid #c8301f; padding-bottom: 10px; }
    .header td { vertical-align: top; border: 0; padding: 0; }
    .right { text-align: right; }
    .title { font-size: 15px; font-weight: bold; margin: 0 0 2px; }
    .boxes { width: 100%; margin-top: 14px; border-collapse: separate; border-spacing: 8px 0; margin-left: -8px; }
    .box { background: #f5f6f8; border-radius: 6px; padding: 10px; vertical-align: top; width: 33%; border: 0; }
    .box h3 { margin: 0 0 4px; font-size: 9.5px; text-transform: uppercase; letter-spacing: .5px; color: #6b7280; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 16px; }
    table.items th { background: #1f2430; color: #fff; font-size: 10px; padding: 7px 6px; text-align: left; }
    table.items td { padding: 7px 6px; border-bottom: 1px solid #e5e7eb; }
    .num { text-align: right; white-space: nowrap; }
    table.totals { width: 52%; margin-left: 48%; border-collapse: collapse; margin-top: 8px; }
    table.totals td { padding: 5px 6px; }
    .discount td { color: #15803d; }
    .grand td { font-size: 13px; font-weight: bold; border-top: 2px solid #1f2430; padding-top: 8px; }
    .stamp { display: inline-block; padding: 4px 10px; border-radius: 4px; font-weight: bold; font-size: 11px; letter-spacing: 1px; border: 2px solid; }
    .stamp-green { color: #15803d; border-color: #15803d; }
    .stamp-orange { color: #c2410c; border-color: #c2410c; }
    .stamp-grey { color: #6b7280; border-color: #6b7280; }
    .note { margin-top: 14px; padding: 8px 10px; border-left: 3px solid #c8301f; background: #fdf3f1; }
    .footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 9px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 6px; }
</style>
</head>
<body>
    <table class="header">
        <tr>
            <td>
                <p class="brand">{{ $company['name'] ?? 'AStore' }}</p>
                <div class="muted small">
                    {{ $company['address'] ?? 'Kinshasa, RDC' }}<br>
                    @if ($phone) +{{ $phone }} @endif
                    @if (! empty($company['email'])) · {{ $company['email'] }} @endif
                </div>
            </td>
            <td class="right">
                <p class="title">Reçu de commande</p>
                <div><strong>{{ $order->order_number }}</strong></div>
                <div class="muted small">Émis le {{ now()->timezone($tz)->format('d/m/Y à H:i') }}</div>
                <div style="margin-top:6px"><span class="stamp {{ $stampClass }}">{{ $stampText }}</span></div>
            </td>
        </tr>
    </table>

    <table class="boxes">
        <tr>
            <td class="box">
                <h3>Client</h3>
                <strong>{{ $order->client->name }}</strong><br>
                {{ trim(implode(', ', array_filter([$order->delivery_street, $order->delivery_district, $order->delivery_city])), ', ') }}
            </td>
            <td class="box">
                <h3>Boutique</h3>
                <strong>{{ $shop }}</strong><br>
                {{ trim(implode(', ', array_filter([$profile?->street, $profile?->district, $profile?->city])), ', ') }}
            </td>
            <td class="box">
                <h3>Commande</h3>
                Passée le {{ $order->created_at->timezone($tz)->format('d/m/Y à H:i') }}<br>
                Statut : <strong>{{ $statusLabel }}</strong><br>
                @if ($delivered) Livrée le {{ $delivered->created_at->timezone($tz)->format('d/m/Y à H:i') }}<br> @endif
                @if ($order->driver) Livreur : {{ $order->driver->name }}<br> @endif
                Paiement : {{ $method }}
            </td>
        </tr>
    </table>

    <table class="items">
        <thead>
            <tr><th>Article</th><th class="num">Qté</th><th class="num">Prix unitaire</th><th class="num">Total</th></tr>
        </thead>
        <tbody>
            @foreach ($order->items as $item)
                <tr>
                    <td>{{ $item->product_name }}@if($item->variant_label)<br><span class="muted small">{{ $item->variant_label }}</span>@endif</td>
                    <td class="num">{{ $item->quantity }}</td>
                    <td class="num">{{ $fmt($item->unit_price, $cur) }}</td>
                    <td class="num">{{ $fmt($item->total, $cur) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        <tr><td>Articles</td><td class="num">{{ $fmt($order->subtotal, $cur) }}</td></tr>
        @if ($discount > 0)
            <tr class="discount">
                <td>Réduction{{ $order->promoCode ? ' (code ' . $order->promoCode->code . ')' : '' }}</td>
                <td class="num">− {{ $fmt($discount, $cur) }}</td>
            </tr>
        @endif
        <tr><td>Livraison</td><td class="num">{{ $fmt($order->delivery_fee, $cur) }}</td></tr>
        <tr><td>Frais de service</td><td class="num">{{ $fmt($order->service_fee, $cur) }}</td></tr>
        <tr class="grand"><td>Total</td><td class="num">{{ $fmt($order->total, $cur) }}</td></tr>
        @if ($pay !== $cur && $order->charge_amount !== null)
            <tr><td class="muted">Payé en {{ $pay }}</td><td class="num"><strong>{{ $fmt($order->charge_amount, $pay) }}</strong></td></tr>
            <tr><td colspan="2" class="muted small right">Taux appliqué : 1 USD = {{ number_format((float) $order->fx_rate, 0, ',', ' ') }} FC</td></tr>
        @endif
        @if ((float) $order->refunded_amount > 0)
            <tr><td>Remboursé</td><td class="num">{{ $fmt($order->refunded_amount, $pay) }}</td></tr>
        @endif
    </table>

    @if ($discount > 0)
        <div class="note">Vous avez économisé <strong>{{ $fmt($discount, $cur) }}</strong> sur cette commande.</div>
    @endif

    @if ($order->notes)
        <p class="muted" style="margin-top:12px">Note : « {{ $order->notes }} »</p>
    @endif

    <div class="footer">
        Ce reçu confirme votre commande sur {{ $company['name'] ?? 'AStore' }}. Il ne remplace pas une facture officielle de la boutique.
        Pour toute question, indiquez le numéro {{ $order->order_number }}.
    </div>
</body>
</html>
