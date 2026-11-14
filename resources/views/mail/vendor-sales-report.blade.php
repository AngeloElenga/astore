<x-mail::message>
# Votre rapport de ventes

Bonjour {{ $vendor->name }}, voici l'activité de **{{ $shop }}** du {{ $from }} au {{ $to }}.

- Commandes reçues : **{{ $stats['orders']['total'] }}**
- Commandes livrées : **{{ $stats['orders']['completed'] }}**
- Commandes annulées : **{{ $stats['orders']['cancelled'] }}**

<x-mail::table>
| Devise | Ventes livrées | Commission | Net pour vous |
|:--|--:|--:|--:|
@foreach ($stats['revenue'] as $currency => $row)
| {{ $currency }} | {{ \App\Support\Money::format($row['sales'], $currency) }} | {{ \App\Support\Money::format($row['commissions'], $currency) }} | {{ \App\Support\Money::format($row['net'], $currency) }} |
@endforeach
</x-mail::table>

@if (count($stats['topProducts']) > 0)
**Vos meilleures ventes**

@foreach ($stats['topProducts'] as $product)
- {{ $product['name'] }} : {{ $product['quantity'] }} vendu(s)
@endforeach
@endif

Le détail est disponible dans votre espace vendeur.

Merci,<br>
L'équipe {{ config('app.name') }}
</x-mail::message>