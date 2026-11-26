<x-mail::message>
# @t('Merci pour votre commande')

@t('Bonjour ' . $order->client->name . ',')

@t('Votre commande ' . $order->order_number . ' auprès de ' . $shop . ' est confirmée. Votre reçu est joint à ce message (PDF).')

<x-mail::table>
| @t('Article') | @t('Qté') | @t('Total') |
|:--|:-:|--:|
@foreach ($order->items as $item)
| {{ $item->product_name }}@if($item->variant_label) ({{ $item->variant_label }})@endif | {{ $item->quantity }} | {{ \App\Support\Money::format($item->total, $currency) }} |
@endforeach
</x-mail::table>

**@t('Total : ' . \App\Support\Money::format($order->charge_amount ?? $order->total, $payCurrency))**

@t("Vous pouvez suivre votre commande à tout moment dans l'application.")

@t('Merci,')<br>
@t("L'équipe AStore")
</x-mail::message>
