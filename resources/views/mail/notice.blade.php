<x-mail::message>
# {{ $heading }}

@foreach ($lines as $line)
{{ $line }}

@endforeach
Merci,<br>
L'équipe {{ config('app.name') }}
</x-mail::message>