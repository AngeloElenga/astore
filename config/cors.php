<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Here you may configure your settings for cross-origin resource sharing
    | or "CORS". This determines what cross-origin operations may execute
    | in web browsers. You are free to adjust these settings as needed.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    // Les methodes HTTP autorisees, pas des adresses : une URL s'etait
    // glissee ici, ce qui faisait refuser toutes les requetes venant
    // d'un navigateur (le site ne le voyait pas, car il passe par son
    // pont /bff cote serveur, ou CORS ne s'applique pas).
    'allowed_methods' => ['*'],

    // L'API s'authentifie par jeton Bearer, pas par cookie de session :
    // ouvrir les origines ne laisse donc pas un autre site agir au nom
    // d'une personne connectee. A restreindre quand les adresses de
    // production seront fixees.
    'allowed_origins' => ['*'],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
