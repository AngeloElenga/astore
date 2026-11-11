<?php

return [
    'fees' => [
        'client_percent' => 0.5,                                // par panier
        'client_minimum' => ['USD' => 0.2, 'CDF' => 500],       // minimum par panier
        'vendor_percent' => 1,                                  // commission sur le sous-total
    ],

    'fx' => [
        'margin_percent' => 0,    // marge facultative sur les conversions, payée par le client
        'max_age_hours'  => 36,   // au-delà, le taux est jugé périmé et les paiements croisés sont refusés
    ],

    'payment' => [
        'pending_minutes' => 15,  // délai pour payer avant annulation
    ],

    'cash' => [
        'enabled'              => true,
        'max_per_order'        => ['USD' => 50, 'CDF' => 120000],
        'min_completed_orders' => 1,   // commandes déjà reçues avant d'avoir droit au cash
        'driver_max_holding'   => ['USD' => 50, 'CDF' => 120000], // maximum que le livreur peut détenir en cash
        'warn_at_percentage'   => 80, // pourcentage à partir duquel on alerte (ex: 80% de la limite)
    ],

    'delivery' => [
        'base_fee'         => ['USD' => 5, 'CDF' => 12000],
        'per_km_fee'       => ['USD' => 0.5, 'CDF' => 1000],
        'road_factor'      => 1.3,
        'max_distance_km'  => 30,
        'driver_radius_km' => 10,
    ],

    'payout' => [
        'minimum' => ['USD' => 5, 'CDF' => 14000],       // retrait minimum
    ],

    'driver' => [
        'deposit_min'   => ['USD' => 50, 'CDF' => 140000],    // caution minimum avant validation
        'trusted_after' => 10,                                // livraisons réussies pour devenir « confirmé »
        'high_value'    => ['USD' => 100, 'CDF' => 280000],   // commandes réservées aux livreurs confirmés
    ],
];