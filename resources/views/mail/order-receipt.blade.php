<x-mail::message>
# Merci pour votre commande

Bonjour {{ $order->client->name }},

Votre commande **{{ $order->order_number }}** auprès de **{{ $shop }}** est confirmée. Votre reçu est joint à ce message (PDF).

<x-mail::table>
| Article | Qté | Total |
|:--|:-:|--:|
@foreach ($order->items as $item)
| {{ $item->product_name }}@if($item->variant_label) ({{ $item->variant_label }})@endif | {{ $item->quantity }} | {{ \App\Support\Money::format($item->total, $currency) }} |
@endforeach
</x-mail::table>

**Total : {{ \App\Support\Money::format($order->charge_amount ?? $order->total, $payCurrency) }}**

Vous pouvez suivre votre commande à tout moment dans l'application.

Merci,<br>
L'équipe {{ config('app.name') }}
</x-mail::message>