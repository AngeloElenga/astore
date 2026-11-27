<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\Translate;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Langue choisie sur le site (en-tête X-Locale : fr, ln, sw, et en, pt, es quand elles sont ouvertes).
 * Elle sert aux SMS et e-mails envoyés pendant
 * la requête, et elle est mémorisée sur le compte pour les notifications envoyées plus tard (push, WhatsApp…).
 * Sans en-tête, la langue du navigateur (Accept-Language) sert pour la requête, sans être mémorisée.
 * La langue de Laravel reste le français : les messages d'erreur de l'API sont traduits par le site.
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        Translate::refresh();   // interrupteurs de langue relus à chaque requête
        $header = $request->header('X-Locale');
        // Langue choisie sur le site, sinon celle du téléphone ou du navigateur (si elle est ouverte), pour cette requête seulement
        $detected = $header !== null && $header !== '' ? null : Translate::fromAcceptLanguage($request->header('Accept-Language'));
        Translate::setCurrent($header !== null && $header !== '' ? $header : $detected);

        try {
            $response = $next($request);
        } finally {
            if ($header !== null && $header !== '') {
                $locale = Translate::normalize($header);
                $user = $request->user();

                if ($user instanceof User && $user->locale !== $locale) {
                    $user->forceFill(['locale' => $locale])->saveQuietly();
                }
            }
            Translate::setCurrent(null);
        }

        return $response;
    }
}
