<?php

return [
    'driver' => env('WHATSAPP_DRIVER', 'fake'),
    'token' => env('WHATSAPP_TOKEN'),
    'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
    'api_version' => env('WHATSAPP_API_VERSION', 'v21.0'),
    'verify_token' => env('WHATSAPP_VERIFY_TOKEN'),
    'app_secret' => env('WHATSAPP_APP_SECRET'),

    // Mettre à false si Meta refuse le modèle contenant le code de livraison
    'client_code_in_message' => env('WHATSAPP_CODE_IN_MESSAGE', true),

    // Langues dans lesquelles vos modèles sont approuvés par Meta (en plus du français), ex. WHATSAPP_LANGUAGES=sw
    // Meta ne propose pas le lingala : ces clients reçoivent le modèle français (l'application reste en lingala).
    'languages' => array_values(array_filter(array_map('trim', explode(',', (string) env('WHATSAPP_LANGUAGES', ''))))),

    'templates' => [
        'new_order' => 'nouvelle_commande',
        'driver_on_the_way' => 'livreur_en_route',
        'driver_on_the_way_nocode' => 'livreur_en_route_sans_code',
        'cash_limit' => 'plafond_especes',
        'driver_arrived' => 'livreur_arrive',
        'payment_to_review' => 'paiement_a_examiner',
        'payment_review' => 'anomalie_paiement',
    ],
];
