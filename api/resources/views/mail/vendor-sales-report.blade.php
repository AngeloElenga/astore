<x-mail::message>
# @t('Votre rapport de ventes')

@t('Bonjour ' . $vendor->name . ', voici l\'activité de ' . $shop . ' du ' . $periodFrom . ' au ' . $periodTo . '.')

- @t('Commandes reçues :') **{{ $stats['orders']['total'] }}**
- @t('Commandes livrées :') **{{ $stats['orders']['completed'] }}**
- @t('Commandes annulées :') **{{ $stats['orders']['cancelled'] }}**

<x-mail::table>
| @t('Devise') | @t('Ventes livrées') | @t('Commission') | @t('Net pour vous') |
|:--|--:|--:|--:|
@foreach ($stats['revenue'] as $currency => $row)
| {{ $currency }} | {{ \App\Support\Money::format($row['sales'], $currency) }} | {{ \App\Support\Money::format($row['commissions'], $currency) }} | {{ \App\Support\Money::format($row['net'], $currency) }} |
@endforeach
</x-mail::table>

@if (count($stats['topProducts']) > 0)
**@t('Vos meilleures ventes')**

@foreach ($stats['topProducts'] as $product)
- {{ $product['name'] }} : {{ $product['quantity'] }} @t('vendu(s)')
@endforeach
@endif

@t('Le détail est disponible dans votre espace vendeur.')

@t('Merci,')<br>
@t("L'équipe AStore")
</x-mail::message>
