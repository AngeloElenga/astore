@php
    $tz      = 'Africa/Kinshasa';
    $profile = $order->vendor->vendorProfile;
    $shop    = $profile?->business_name ?? $order->vendor->name;
    $first   = \Illuminate\Support\Str::before((string) $order->client?->name, ' ');
    $units   = (int) $order->items->sum('quantity');
    $cash    = $order->checkout?->payment_method?->value === 'cash';
@endphp
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 26px 30px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #1f2430; }
    h1 { font-size: 20px; margin: 0; }
    .muted { color: #6b7280; }
    .small { font-size: 10px; }
    .head { width: 100%; border-bottom: 2px solid #1f2430; padding-bottom: 8px; margin-bottom: 14px; }
    .head td { vertical-align: top; }
    .big { font-size: 26px; font-weight: bold; letter-spacing: 1px; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 6px; }
    table.items th { text-align: left; font-size: 10px; text-transform: uppercase; color: #6b7280; border-bottom: 1px solid #d1d5db; padding: 6px 4px; }
    table.items td { border-bottom: 1px solid #e5e7eb; padding: 10px 4px; }
    .box { display: inline-block; width: 14px; height: 14px; border: 1.5px solid #1f2430; }
    .qty { font-size: 18px; font-weight: bold; text-align: center; }
    .note { margin-top: 14px; padding: 10px; border: 1px dashed #9ca3af; }
    .checks { margin-top: 22px; width: 100%; }
    .checks td { padding: 6px 0; }
    .sign { margin-top: 26px; width: 100%; }
    .sign td { width: 50%; padding-top: 28px; border-top: 1px solid #9ca3af; font-size: 10px; color: #6b7280; }
</style>
</head>
<body>
<table class="head">
    <tr>
        <td>
            <h1>Bon de préparation</h1>
            <div class="muted">{{ $shop }}</div>
        </td>
        <td style="text-align:right">
            <div class="big">{{ $order->order_number }}</div>
            <div class="small muted">Commande du {{ $order->created_at->timezone($tz)->format('d/m/Y à H:i') }}</div>
            <div class="small muted">Imprimé le {{ now()->timezone($tz)->format('d/m/Y à H:i') }}</div>
        </td>
    </tr>
</table>

<table style="width:100%">
    <tr>
        <td><strong>Client :</strong> {{ $first ?: '—' }}</td>
        <td><strong>Quartier :</strong> {{ $order->delivery_district ?: $order->delivery_city }}</td>
        <td style="text-align:right"><strong>{{ $units }}</strong> article{{ $units > 1 ? 's' : '' }}</td>
    </tr>
</table>

<table class="items">
    <thead>
        <tr>
            <th style="width:28px">Prêt</th>
            <th>Produit</th>
            <th style="width:70px;text-align:center">Quantité</th>
        </tr>
    </thead>
    <tbody>
        @foreach ($order->items as $item)
            <tr>
                <td><span class="box"></span></td>
                <td>
                    {{ $item->product_name }}
                    <div class="small muted">Réf. produit n° {{ $item->product_id }}</div>
                </td>
                <td class="qty">× {{ $item->quantity }}</td>
            </tr>
        @endforeach
    </tbody>
</table>

@if ($order->notes)
    <div class="note"><strong>Note du client :</strong> {{ $order->notes }}</div>
@endif

<table class="checks">
    <tr><td><span class="box"></span>&nbsp; Chaque article vérifié (bon produit, bon état)</td></tr>
    <tr><td><span class="box"></span>&nbsp; Colis bien fermé, numéro {{ $order->order_number }} écrit dessus</td></tr>
    @if ($cash)
        <tr><td><span class="box"></span>&nbsp; Paiement en espèces à la livraison : le livreur encaisse, rien à demander au client ici</td></tr>
    @endif
</table>

<table class="sign">
    <tr>
        <td>Préparé par</td>
        <td>Remis au livreur (nom et heure)</td>
    </tr>
</table>

<p class="small muted" style="margin-top:18px">
    Ne remettez le colis qu'au livreur AStore affiché dans votre espace pour cette commande.
    Le code de livraison est donné par le client au livreur, jamais par la boutique.
</p>
</body>
</html>
