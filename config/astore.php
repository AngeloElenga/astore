<?php

return [
    // Frais de service de la plateforme, en % du sous-total de chaque commande
    'service_fee_percent' => 5,

    'delivery' => [
        // Frais de base (prise en charge)
        'base_fee' => ['USD' => 2, 'CDF' => 5000],

        // Prix par kilomètre
        'per_km_fee' => ['USD' => 0.1291, 'CDF' => 300],

        // Passe de la distance à vol d'oiseau à une distance routière estimée
        'road_factor' => 1.3,

        // Au-delà, la livraison est refusée
        'max_distance_km' => 50,

        // Rayon autour du livreur dans lequel il voit les commandes disponibles
        'driver_radius_km' => 10,
    ],
];