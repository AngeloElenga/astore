<?php

return [
    // fake (tests et développement) | pawapay (production)
    'gateway' => env('PAYMENT_GATEWAY', 'fake'),
    'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET'),

    /*
    |--------------------------------------------------------------------------
    | Frais de passerelle absorbés par AStore
    |--------------------------------------------------------------------------
    |
    | Le client paie le prix affiché et le vendeur touche sa part entière :
    | les frais du fournisseur de paiement sont à la charge d'AStore. Ils
    | doivent donc être enregistrés, sinon le revenu de la plateforme paraît
    | plus élevé qu'il ne l'est.
    |
    | « percent » est appliqué au montant de la transaction. « operator » est
    | la part retenue par l'opérateur mobile money, qui s'ajoute à celle du
    | fournisseur. Laisser 0 tant que la grille n'est pas confirmée : le frais
    | est alors sous-estimé, et le rapport le signale comme une estimation.
    |
    */
    'fees' => [
        'pawapay' => [
            // 1 % sur les encaissements comme sur les versements, sans frais
            // d'installation ni abonnement (formule Standard, pawapay.io/plans).
            'collection_percent' => (float) env('PAWAPAY_COLLECTION_PERCENT', 1.0),
            'payout_percent' => (float) env('PAWAPAY_PAYOUT_PERCENT', 1.0),
            // Part de l'opérateur, par opérateur. À remplir dès que les
            // grilles M-Pesa, Orange, Airtel et Afrimoney seront confirmées.
            'operator_percent' => [
                'mpesa' => (float) env('FEE_MPESA_PERCENT', 0),
                'orange_money' => (float) env('FEE_ORANGE_PERCENT', 0),
                'airtel_money' => (float) env('FEE_AIRTEL_PERCENT', 0),
                'afrimoney' => (float) env('FEE_AFRIMONEY_PERCENT', 0),
            ],
        ],

        // Paiement par carte : fournisseur pas encore retenu.
        'card' => [
            'collection_percent' => (float) env('CARD_COLLECTION_PERCENT', 0),
            'payout_percent' => 0.0,
            'operator_percent' => [],
        ],

        // Passerelle de test : aucun frais, pour que les tests restent nets.
        'fake' => [
            'collection_percent' => 0.0,
            'payout_percent' => 0.0,
            'operator_percent' => [],
        ],
    ],

    'pawapay' => [
        'token' => env('PAWAPAY_TOKEN'),
        'sandbox' => (bool) env('PAWAPAY_SANDBOX', true),
        'customer_message' => env('PAWAPAY_MESSAGE', 'AStore'),
        // Adresses d'où pawaPay envoie ses rappels (docs.pawapay.io/using_the_api). Vide = pas de contrôle.
        'callback_ips' => array_filter(explode(',', (string) env('PAWAPAY_CALLBACK_IPS',
            env('PAWAPAY_SANDBOX', true)
                ? '3.64.89.224'
                : '18.192.208.15,18.195.113.136,3.72.212.107,54.73.125.42,54.155.38.214,54.73.130.113'))),
    ],
];
