<?php

return [
    // fake (tests et développement) | pawapay (production)
    'gateway'        => env('PAYMENT_GATEWAY', 'fake'),
    'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET'),

    'pawapay' => [
        'token'            => env('PAWAPAY_TOKEN'),
        'sandbox'          => (bool) env('PAWAPAY_SANDBOX', true),
        'customer_message' => env('PAWAPAY_MESSAGE', 'AStore'),
        // Adresses d'où pawaPay envoie ses rappels (docs.pawapay.io/using_the_api). Vide = pas de contrôle.
        'callback_ips'     => array_filter(explode(',', (string) env('PAWAPAY_CALLBACK_IPS',
            env('PAWAPAY_SANDBOX', true)
                ? '3.64.89.224'
                : '18.192.208.15,18.195.113.136,3.72.212.107,54.73.125.42,54.155.38.214,54.73.130.113'))),
    ],
];
