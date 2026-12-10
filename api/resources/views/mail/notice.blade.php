<x-mail::message>
# @t($heading)

@foreach ($lines as $line)
@t($line)

@endforeach
@t('Merci,')<br>
@t("L'équipe AStore")
</x-mail::message>
