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
        'source'         => 'manual',   // manual : saisi par l'admin · auto : récupéré toutes les 6 h (l'admin peut toujours corriger)
        'auto_url'       => 'https://open.er-api.com/v6/latest/USD',
        'auto_max_change_percent' => 15,   // variation au-delà de laquelle le taux automatique est refusé (l'admin est prévenu)
    ],

    'payment' => [
        'pending_minutes' => 15,  // délai pour payer avant annulation
    ],

    'cash' => [
        'enabled'              => true,
        'max_per_order'        => ['USD' => 50, 'CDF' => 120000],
        'min_completed_orders' => 0,   // commandes déjà reçues avant d'avoir droit au cash
        'max_failed_deliveries' => 2,  // livraisons ratées (absent, refus) au-delà desquelles le client ne peut plus payer en espèces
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
        'handover_radius_m'    => 300,   // à la remise, le livreur doit être à moins de N mètres du client (si le contrôle est activé)
        'failed_driver_paid'   => true,  // livraison ratée par la faute du client : le livreur est quand même payé pour la course
    ],

    'payout' => [
        'minimum' => ['USD' => 5, 'CDF' => 14000],       // retrait minimum
        'hold_hours' => 6,       // Délais avant retrait minimum
    ],

    'driver' => [
        'deposit_min'   => ['USD' => 50, 'CDF' => 140000],    // caution minimum avant validation
        'trusted_after' => 10,                                // livraisons réussies pour devenir « confirmé »
        'high_value'    => ['USD' => 100, 'CDF' => 280000],   // commandes réservées aux livreurs confirmés
        // Consignes affichées au livreur pour reverser les espèces (modifiables dans les Paramètres)
        'remit_instructions' => "Reversez les espèces chaque jour avant 19 h, au bureau AStore ou par mobile money au numéro indiqué par l'équipe. Gardez la référence de la transaction : elle apparaîtra dans votre historique dès que l'équipe l'aura enregistrée.",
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
        'public_stats'         => false,  // Chiffres réels sur les pages publiques (au-dessus du seuil)
        'contact_form'         => true,   // Formulaire de contact
        'admin_roles'          => false,  // Rôles de l'équipe admin (Super Admin + sous-admins aux droits limités)
        'vendor_staff'         => false,  // Employés des boutiques (Gérant, Préparateur, Catalogue)
        'handover_geofence'    => false,  // Contrôle de position du livreur à la remise
        'product_views'        => true,   // Nombre de vues affiché sur les fiches produit
        'review_replies'       => true,   // La boutique répond publiquement aux avis
        'review_photos'        => true,   // Les clients joignent jusqu'à 3 photos à leur avis
        'sales_charts'         => true,   // Graphiques de ventes dans l'espace vendeur
        'picking_slip'         => true,   // Bon de préparation imprimable pour chaque commande
        'product_import'       => true,   // Import / export du catalogue en Excel
        'referral'             => false,  // Parrainage : bon de bienvenue pour le filleul, bon pour le parrain après sa 1re livraison
        'guest_checkout'       => true,   // Commander sans créer de compte (nom + numéro confirmé par code)
        'price_offers'         => true,   // Négociation du prix (le vendeur choisit les produits négociables)
        'chat_shop'            => true,   // Discussion client ↔ boutique
        'chat_admin'           => true,   // Discussion de l'équipe admin (salon + messages directs)
        'chat_vendor_team'     => true,   // Discussion de la boutique avec ses employés (si les employés sont activés)
        'chat_mask_contacts'   => true,   // Numéros, e-mails et liens WhatsApp masqués entre client et boutique
    ],

    'claims' => [
        'window_days' => 3,   // délai pour réclamer après la livraison
    ],

    // Coordonnées et présentation, affichées sur les pages publiques (modifiables dans les Paramètres)
    'company' => [
        'name'        => 'AStore',
        'tagline'     => 'Achetez chez les commerçants de Kinshasa, faites-vous livrer chez vous.',
        'about'       => "AStore est une plateforme congolaise qui relie les commerçants de Kinshasa à leurs clients. Les boutiques vendent en ligne sans avoir à gérer la livraison, les clients commandent depuis leur téléphone et suivent leur livreur en direct, et des livreurs indépendants gagnent leur vie à chaque course.\n\nL'argent du client est protégé jusqu'à la livraison : le vendeur n'est payé que lorsque le client a reçu son colis et donné son code.",
        'phone'       => '243813761498',
        'whatsapp'    => '243813761498',
        'email'       => 'contact@astore.cd',
        'address'     => 'Kahemba 26, Ngampama, Nsele, Kinshasa, RDC',
        'hours'       => 'Lundi à vendredi : 8 h – 18 h · Samedi : 9 h – 14 h',
        'latitude'    => -4.325,
        'longitude'   => 15.322,
        'facebook'    => '',
        'instagram'   => '',
        'tiktok'      => '',
        'validation_delay' => '24 à 48 heures',   // délai annoncé pour valider un vendeur ou un livreur
        'stats_min'   => 20,                       // un chiffre n'est affiché publiquement qu'à partir de ce seuil
    ],

    'ai' => [
        'daily_limit'          => 500,    // appels IA par jour au maximum (reste dans le quota gratuit)
        'moderation_auto_hide' => false,  // masquer automatiquement les cas évidents en attendant l'équipe
    ],

    'security' => [
        // Double vérification obligatoire pour toute l'équipe admin (désactivée seulement dans les tests)
        'admin_2fa_required' => env('ADMIN_2FA_REQUIRED', true),
        'api_per_minute'       => (int) env('API_PER_MINUTE', 240),   // requêtes par minute et par compte
        'api_guest_per_minute' => (int) env('API_GUEST_PER_MINUTE', 600),
    ],

    // Négociation du prix
    'offers' => [
        'min_percent'    => 50,   // une offre sous 50 % du prix affiché est refusée d'office (pas de propositions insultantes)
        'max_rounds'     => 3,    // allers-retours au maximum
        'respond_hours'  => 24,   // délai pour répondre à une proposition
        'valid_hours'    => 48,   // prix accepté : à commander dans ce délai
        'max_open'       => 5,    // négociations en cours au maximum par client
    ],

    // Parrainage (financé par la plateforme)
    'referral' => [
        'referee_discount' => ['USD' => 2, 'CDF' => 5000],     // bon de bienvenue du filleul (1re commande)
        'referrer_reward'  => ['USD' => 2, 'CDF' => 5000],     // bon du parrain, après la 1re livraison du filleul
        'min_order'        => ['USD' => 10, 'CDF' => 25000],   // panier minimum pour utiliser ces bons
        'valid_days'       => 60,                              // durée de validité des bons
        'max_per_month'    => 20,                              // bons de parrain au maximum par mois et par personne
    ],

    // Sauvegardes (php artisan backup:run) — voir DEPLOIEMENT.md
    'backup' => [
        'mysqldump' => env('MYSQLDUMP_PATH', 'mysqldump'),   // WAMP : C:\\wamp64\\bin\\mysql\\mysql8.x.x\\bin\\mysqldump.exe
        'keep_days' => (int) env('BACKUP_KEEP_DAYS', 14),
        'disk'      => env('BACKUP_DISK'),                     // ex. s3 : copie hors du serveur
    ],

    'notifications' => [
        'admin_every_step'  => false,  // l'équipe reçoit chaque étape de chaque commande (sinon : annulations, désistements, réclamations, paiements)
        'drivers_new_order' => true,   // les livreurs disponibles proches sont notifiés d'une commande prête
    ],
];
