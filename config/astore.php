<?php

return [
    'fees' => [
        'client_percent' => 2,                                  // par panier
        'client_minimum' => ['USD' => 0.3, 'CDF' => 800],       // minimum par panier
        'vendor_percent' => 5,                                  // commission sur le sous-total
        'delivery_commision_percent' => 5,                      // commission sur le livreur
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
        'min_completed_orders' => 0,   // commandes déjà reçues avant d'avoir droit au cash
        'driver_max_holding'   => ['USD' => 50, 'CDF' => 120000], // maximum que le livreur peut détenir en cash
        'warn_at_percent'   => 80, // pourcentage à partir duquel on alerte (ex: 80% de la limite)
    ],

    'delivery' => [
        'base_fee'         => ['USD' => 5, 'CDF' => 12000],
        'per_km_fee'       => ['USD' => 0.5, 'CDF' => 1000],
        'road_factor'      => 1.3,
        'max_distance_km'  => 30,
        'driver_radius_km' => 10,
        'proof_photo_required' => false,
    ],

    'payout' => [
        'minimum' => ['USD' => 5, 'CDF' => 14000],       // retrait minimum
        'hold_hours' => 6,       // Délais avant retrait minimum
    ],

    'driver' => [
        'deposit_min'   => ['USD' => 50, 'CDF' => 140000],    // caution minimum avant validation
        'trusted_after' => 10,                                // livraisons réussies pour devenir « confirmé »
        'high_value'    => ['USD' => 100, 'CDF' => 280000],   // commandes réservées aux livreurs confirmés
    ],

    'reviews' => [
        'window_days'     => 7,     // délai pour noter après la livraison
        'alert_below'     => 3.5,   // alerte admin sous cette moyenne...
        'alert_min_count' => 10,    // ... avec au moins ce nombre de notes
    ],

    'history' => [
        'retention_days'   => 180,   // historique de navigation conservé
        'proof_photo_days' => 90,    // photos de preuve conservées
    ],

    'routing' => [
        'driver'               => 'estimate',   // estimate (gratuit, sans trafic) | google (trafic réel, payant)
        'average_speed_kmh'    => 20,           // vitesse utilisée par l'estimation simple
        'recompute_minutes'    => 5,            // recalcul de l'heure d'arrivée au plus toutes les N minutes...
        'recompute_min_meters' => 300,          // ... et seulement si le livreur a bougé d'au moins N mètres
        'yellow_ratio'         => 1.15,         // trajet 15 % plus long que sans trafic : jaune
        'red_ratio'            => 1.5,          // 50 % plus long : rouge
        'cache_minutes'        => 5,            // un même trajet n'est pas redemandé pendant 5 minutes
    ],

    'otp' => [
        'channel'       => 'whatsapp',   // canal principal des codes : whatsapp | sms
        'fallback'      => true,         // si WhatsApp refuse le message, SMS automatique
        'daily_sms_cap' => 500,          // au-delà, plus aucun SMS ce jour-là (anti-fraude)
    ],

    'features' => [
        'claims'               => false,  // Signaler un problème
        'promo_codes'          => false,  // Codes promo
        'map_picker'           => true,   // Adresse placée sur une carte
        'storefront'           => true,   // Vitrine enrichie des boutiques
        'realtime'             => false,  // Temps réel (Reverb)
        'sound'                => true,   // Son des nouvelles commandes
        'login_google'         => false,  // Connexion avec Google
        'login_apple'          => false,  // Connexion avec Apple
        'ai_product_assistant' => false,  // IA : rédaction des fiches produit
        'ai_search'            => false,  // IA : recherche tolérante aux fautes
        'ai_moderation'        => false,  // IA : aide à la modération
    ],

    'claims' => [
        'window_days' => 3,   // délai pour réclamer après la livraison
    ],
];
