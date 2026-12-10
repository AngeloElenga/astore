<?php

return [
    'fees' => [
        'client_percent' => 2,                                  // par panier
        'client_minimum' => ['USD' => 0.3, 'CDF' => 800],       // minimum par panier
        'vendor_percent' => 5,                                  // commission sur le sous-total
        'delivery_commission_percent' => 5,                      // commission sur le livreur
    ],

    'fx' => [
        'margin_percent' => 0,    // marge facultative sur les conversions, payée par le client
        'max_age_hours' => 36,   // au-delà, le taux est jugé périmé et les paiements croisés sont refusés
        'source' => 'manual',   // manual : saisi par l'admin · auto : récupéré toutes les 6 h (l'admin peut toujours corriger)
        'auto_url' => 'https://open.er-api.com/v6/latest/USD',
        'auto_max_change_percent' => 15,   // variation au-delà de laquelle le taux automatique est refusé (l'admin est prévenu)
    ],

    'payment' => [
        'pending_minutes' => 15,  // délai pour payer avant annulation
    ],

    'cash' => [
        'enabled' => true,
        'max_per_order' => ['USD' => 50, 'CDF' => 120000],
        'min_completed_orders' => 0,   // commandes déjà reçues avant d'avoir droit au cash
        'max_failed_deliveries' => 2,  // livraisons ratées (absent, refus) au-delà desquelles le client ne peut plus payer en espèces
        'driver_max_holding' => ['USD' => 50, 'CDF' => 120000], // maximum que le livreur peut détenir en cash
        'warn_at_percent' => 80, // pourcentage à partir duquel on alerte (ex: 80% de la limite)
        // Retrait en boutique payé en espèces : la boutique encaisse tout, la part d'AStore est déduite de ses prochains gains
        'pickup_allowed' => false,
        'vendor_max_debt' => ['USD' => 50, 'CDF' => 140000],   // au-delà, la boutique n'accepte plus les espèces (paiement en ligne)
    ],

    'delivery' => [
        'base_fee' => ['USD' => 5, 'CDF' => 12000],
        'per_km_fee' => ['USD' => 0.5, 'CDF' => 1000],
        'road_factor' => 1.3,
        'max_distance_km' => 30,
        'driver_radius_km' => 10,
        'proof_photo_required' => false,
        'handover_radius_m' => 300,   // à la remise, le livreur doit être à moins de N mètres du client (si le contrôle est activé)
        'failed_driver_paid' => true,  // livraison ratée par la faute du client : le livreur est quand même payé pour la course
        // Livraison groupée (panier de plusieurs boutiques, un seul livreur)
        'group_discount_percent' => 40,  // remise sur les frais de livraison de chaque boutique en plus de la première
        'group_max_shops' => 3,   // boutiques au maximum dans une même course
        'group_radius_km' => 4,   // distance maximale entre les boutiques du groupe
        'group_wait_minutes' => 45,  // attente maximale d'une boutique en retard avant de partir sans elle
        'pickup_hold_hours' => 72,   // retrait en boutique : commande annulée si le client ne vient pas (remboursée si payée)
        // Objets lourds : supplément ajouté aux frais de livraison (le livreur le touche) et véhicules acceptés
        'size_classes' => [
            'bulky' => ['surcharge' => ['USD' => 3, 'CDF' => 8000], 'vehicles' => ['tricycle', 'voiture', 'camionnette']],
            'xl' => ['surcharge' => ['USD' => 10, 'CDF' => 28000], 'vehicles' => ['camionnette']],
        ],
    ],

    // Programme de fidélité : points gagnés à la livraison, échangés contre un bon d'achat
    'loyalty' => [
        'points_per' => ['USD' => 1, 'CDF' => 0.0004],     // points par unité dépensée en articles (1 pt / 1 $, 1 pt / 2 500 FC)
        'point_value' => ['USD' => 0.01, 'CDF' => 25],      // valeur d'un point en bon d'achat
        'min_redeem' => 500,                               // points minimum pour un bon
        'voucher_days' => 60,                                // validité du bon
        'min_order' => ['USD' => 5, 'CDF' => 14000],      // panier minimum pour utiliser le bon
    ],

    // Abonnement livraison des clients (frais de livraison réduits, remise payée par AStore)
    'delivery_pass' => [
        'prices' => ['weekly' => ['USD' => 2, 'CDF' => 5500], 'monthly' => ['USD' => 6, 'CDF' => 17000], 'quarterly' => ['USD' => 15, 'CDF' => 42000]],
        'deliveries' => ['weekly' => 3, 'monthly' => 12, 'quarterly' => 40],   // livraisons remisées par période
        'discount_percent' => 50,
        'max_discount' => ['USD' => 2, 'CDF' => 5500],                            // remise maximale par course
        'communes' => [],                                                     // communes concernées (vide : toutes)
    ],

    // Niveaux des livreurs (note pondérée : un mauvais avis isolé ne fait pas chuter un bon livreur)
    'driver_levels' => [
        'levels' => [
            ['code' => 'debutant', 'name' => 'Débutant', 'deliveries' => 0,   'rating' => 0,   'hold_hours' => null, 'priority_seconds' => 120],
            ['code' => 'confirme', 'name' => 'Confirmé', 'deliveries' => 20,  'rating' => 4.3, 'hold_hours' => 4,    'priority_seconds' => 60],
            ['code' => 'expert',   'name' => 'Expert',   'deliveries' => 100, 'rating' => 4.6, 'hold_hours' => 2,    'priority_seconds' => 0],
            ['code' => 'or',       'name' => 'Or',       'deliveries' => 300, 'rating' => 4.8, 'hold_hours' => 0,    'priority_seconds' => 0],
        ],
        'rating_prior' => 4.5,   // note de départ supposée…
        'rating_weight' => 10,    // … qui compte comme 10 avis
    ],

    // Bonus livreurs : heures de pointe et pluie, payés par AStore, dans la limite d'un budget par jour
    'surge' => [
        'windows' => [
            ['label' => 'Heure de pointe', 'days' => [1, 2, 3, 4, 5], 'from' => '17:00', 'to' => '20:00', 'bonus' => ['USD' => 0.5, 'CDF' => 1500]],
            ['label' => 'Samedi',          'days' => [6],             'from' => '10:00', 'to' => '18:00', 'bonus' => ['USD' => 0.5, 'CDF' => 1500]],
        ],
        'rain_until' => null,                              // bouton « Pluie » de l'admin : actif jusqu'à cette heure
        'rain_bonus' => ['USD' => 1, 'CDF' => 2800],
        'daily_budget' => ['USD' => 30, 'CDF' => 84000],
    ],

    // Achat groupé entre amis
    'group_buy' => [
        'default_hours' => 48,   // durée d'un groupe si le vendeur n'en choisit pas
        'max_hours' => 168,  // durée maximale (7 jours)
        'max_quantity' => 5,    // articles au plus par participant
    ],

    'payout' => [
        'minimum' => ['USD' => 5, 'CDF' => 14000],       // retrait minimum
        'hold_hours' => 6,       // Délais avant retrait minimum
    ],

    'driver' => [
        'deposit_min' => ['USD' => 50, 'CDF' => 140000],    // caution minimum avant validation
        'trusted_after' => 10,                                // livraisons réussies pour devenir « confirmé »
        'high_value' => ['USD' => 100, 'CDF' => 280000],   // commandes réservées aux livreurs confirmés
        // Consignes affichées au livreur pour reverser les espèces (modifiables dans les Paramètres)
        'remit_instructions' => "Reversez les espèces chaque jour avant 19 h, au bureau AStore ou par mobile money au numéro indiqué par l'équipe. Gardez la référence de la transaction : elle apparaîtra dans votre historique dès que l'équipe l'aura enregistrée.",
    ],

    'reviews' => [
        'window_days' => 7,     // délai pour noter après la livraison
        'alert_below' => 3.5,   // alerte admin sous cette moyenne...
        'alert_min_count' => 10,    // ... avec au moins ce nombre de notes
    ],

    'history' => [
        'retention_days' => 180,   // historique de navigation conservé
        'proof_photo_days' => 90,    // photos de preuve conservées
    ],

    'routing' => [
        'driver' => 'estimate',   // estimate (gratuit, sans trafic) | google (trafic réel, payant)
        'average_speed_kmh' => 20,           // vitesse utilisée par l'estimation simple
        'recompute_minutes' => 5,            // recalcul de l'heure d'arrivée au plus toutes les N minutes...
        'recompute_min_meters' => 300,         // ... et seulement si le livreur a bougé d'au moins N mètres
        'yellow_ratio' => 1.15,         // trajet 15 % plus long que sans trafic : jaune
        'red_ratio' => 1.5,          // 50 % plus long : rouge
        'cache_minutes' => 5,            // un même trajet n'est pas redemandé pendant 5 minutes
    ],

    'otp' => [
        'channel' => 'whatsapp',   // canal principal des codes : whatsapp | sms
        'fallback' => true,         // si WhatsApp refuse le message, SMS automatique
        'daily_sms_cap' => 500,          // au-delà, plus aucun SMS ce jour-là (anti-fraude)
    ],

    'features' => [
        'claims' => false,  // Signaler un problème
        'promo_codes' => false,  // Codes promo
        'map_picker' => true,   // Adresse placée sur une carte
        'storefront' => true,   // Vitrine enrichie des boutiques
        'realtime' => false,  // Temps réel (Reverb)
        'sound' => true,   // Son des nouvelles commandes
        'login_google' => false,  // Connexion avec Google
        'login_apple' => false,  // Connexion avec Apple
        'ai_product_assistant' => false,  // IA : rédaction des fiches produit
        'ai_search' => false,  // IA : recherche tolérante aux fautes
        'ai_moderation' => false,  // IA : aide à la modération
        'ai_assistant' => false,  // Assistant IA : questions-réponses (clients), conseils (vendeurs), aide à l'équipe (admin)
        'public_stats' => false,  // Chiffres réels sur les pages publiques (au-dessus du seuil)
        'contact_form' => true,   // Formulaire de contact
        'admin_roles' => false,  // Rôles de l'équipe admin (Super Admin + sous-admins aux droits limités)
        'vendor_staff' => false,  // Employés des boutiques (Gérant, Préparateur, Catalogue)
        'handover_geofence' => false,  // Contrôle de position du livreur à la remise
        'product_views' => true,   // Nombre de vues affiché sur les fiches produit
        'review_replies' => true,   // La boutique répond publiquement aux avis
        'review_photos' => true,   // Les clients joignent jusqu'à 3 photos à leur avis
        'sales_charts' => true,   // Graphiques de ventes dans l'espace vendeur
        'picking_slip' => true,   // Bon de préparation imprimable pour chaque commande
        'product_import' => true,   // Import / export du catalogue en Excel
        'referral' => false,  // Parrainage : bon de bienvenue pour le filleul, bon pour le parrain après sa 1re livraison
        'guest_checkout' => true,   // Commander sans créer de compte (nom + numéro confirmé par code)
        'work_zones' => true,   // Communes et horaires des livreurs, communes livrées par les boutiques
        'team_alerts' => true,   // Bouton « Alerter l'équipe » (SOS livreur avec position)
        'grouped_delivery' => true,   // Livraison groupée : un seul livreur pour un panier de plusieurs boutiques proches
        'group_buy' => true,   // Achat groupé entre amis : prix de gros quand le groupe est complet
        'subscriptions' => false,  // Abonnements des boutiques (formules, essai gratuit, commission par formule)
        'vendor_kyb' => false,  // Vérification des boutiques : « Vendeur Approuvé » (simplifié) et « Vendeur Vérifié » (documents officiels)
        'loyalty' => false,  // Programme de fidélité (points sur chaque commande livrée)
        'delivery_pass' => false,  // Abonnement livraison des clients (frais réduits)
        'wishlists' => false,  // Listes d'envies partageables (mariage, anniversaire, naissance)
        'driver_levels' => false,  // Niveaux des livreurs (retraits plus rapides, courses en priorité)
        'surge_bonus' => false,  // Bonus livreurs aux heures de pointe et par temps de pluie
        'heavy_items' => false,  // Objets lourds : taille des produits, supplément et livreurs avec le bon véhicule
        'store_pickup' => false,  // Retrait en boutique (sans livraison)
        'vendor_delivery' => false,  // Livraison par la boutique elle-même (meubles, gros volumes…)
        'deposit_booking' => false,  // Réservation avec acompte (véhicules…) : remise en main propre à la boutique
        'promo_popup' => false,  // Fenêtre « Bons plans » : promotions des boutiques montrées aux visiteurs
        'price_offers' => true,   // Négociation du prix (le vendeur choisit les produits négociables)
        'chat_shop' => true,   // Discussion client ↔ boutique
        'chat_admin' => true,   // Discussion de l'équipe admin (salon + messages directs)
        'chat_vendor_team' => true,   // Discussion de la boutique avec ses employés (si les employés sont activés)
        'chat_mask_contacts' => true,   // Numéros, e-mails et liens WhatsApp masqués entre client et boutique
        'lang_en' => false,  // Site et messages en anglais (choisi selon la langue du téléphone ou du navigateur)
        'lang_pt' => false,  // Site et messages en portugais (Angola, Mozambique)
        'lang_es' => false,  // Site et messages en espagnol
        'multi_city' => false,  // Plusieurs villes : chaque boutique et chaque livreur appartient à une ville
    ],

    // Villes ouvertes (couverture nationale). Kinshasa reste la ville par défaut ; les autres s'ouvrent dans les Paramètres
    // quand l'interrupteur « multi_city » est allumé. Les communes de chaque ville sont dans App\Support\Cities.
    'cities' => [
        'enabled' => ['Kinshasa'],
        'default' => 'Kinshasa',
    ],

    'claims' => [
        'window_days' => 3,   // délai pour réclamer après la livraison
    ],

    // Coordonnées et présentation, affichées sur les pages publiques (modifiables dans les Paramètres)
    'company' => [
        'name' => 'AStore',
        'tagline' => 'Achetez chez les commerçants de Kinshasa, faites-vous livrer chez vous.',
        'about' => "AStore est une plateforme congolaise qui relie les commerçants de Kinshasa à leurs clients. Les boutiques vendent en ligne sans avoir à gérer la livraison, les clients commandent depuis leur téléphone et suivent leur livreur en direct, et des livreurs indépendants gagnent leur vie à chaque course.\n\nL'argent du client est protégé jusqu'à la livraison : le vendeur n'est payé que lorsque le client a reçu son colis et donné son code.",
        'phone' => '243813761498',
        'whatsapp' => '243813761498',
        'email' => 'contact@astore.cd',
        'address' => 'Kahemba 26, Ngampama, Nsele, Kinshasa, RDC',
        'hours' => 'Lundi à vendredi : 8 h – 18 h · Samedi : 9 h – 14 h',
        'latitude' => -4.325,
        'longitude' => 15.322,
        'facebook' => '',
        'instagram' => '',
        'tiktok' => '',
        'validation_delay' => '24 à 48 heures',   // délai annoncé pour valider un vendeur ou un livreur
        'stats_min' => 20,                       // un chiffre n'est affiché publiquement qu'à partir de ce seuil
    ],

    'ai' => [
        'daily_limit' => 500,    // appels IA par jour au maximum (reste dans le quota gratuit)
        'chat_per_user_daily' => 20,  // questions à l'assistant par personne et par jour (0 = sans limite)
        'chat_per_guest_daily' => 10,  // questions par visiteur non connecté (par adresse IP) et par jour
        'chat_guest_daily_total' => 200,  // plafond commun à tous les visiteurs, pour garder le quota aux comptes
        'moderation_auto_hide' => false,  // masquer automatiquement les cas évidents en attendant l'équipe
    ],

    'security' => [
        // Double vérification obligatoire pour toute l'équipe admin (désactivée seulement dans les tests)
        'admin_2fa_required' => env('ADMIN_2FA_REQUIRED', true),
        'api_per_minute' => (int) env('API_PER_MINUTE', 240),   // requêtes par minute et par compte
        'api_guest_per_minute' => (int) env('API_GUEST_PER_MINUTE', 600),
    ],

    // Alertes urgentes : SMS d'astreinte (numéro au format 243…) en plus des notifications aux admins
    'alerts' => [
        'sms_to' => env('ALERT_SMS_TO', ''),
    ],

    // Négociation du prix
    // Réservation avec acompte (véhicules, gros équipements)
    'deposit' => [
        'min_percent' => 5,    // acompte minimum demandé par la boutique
        'max_percent' => 50,   // acompte maximum
        'hold_days' => 14,     // délai pour venir voir et récupérer l'article ; ensuite la réservation est annulée et l'acompte remboursé
    ],

    // Fenêtre « Bons plans » (promotions des boutiques)
    'promo_popup' => [
        'every_hours' => 12,   // une même personne la revoit au plus toutes les N heures
        'delay_seconds' => 4,  // attente avant de l'ouvrir (le temps de voir la page)
    ],

    'offers' => [
        'min_percent' => 50,   // une offre sous 50 % du prix affiché est refusée d'office (pas de propositions insultantes)
        'max_rounds' => 3,    // allers-retours au maximum
        'respond_hours' => 24,   // délai pour répondre à une proposition
        'valid_hours' => 48,   // prix accepté : à commander dans ce délai
        'max_open' => 5,    // négociations en cours au maximum par client
    ],

    // Parrainage (financé par la plateforme)
    'referral' => [
        'referee_discount' => ['USD' => 2, 'CDF' => 5000],     // bon de bienvenue du filleul (1re commande)
        'referrer_reward' => ['USD' => 2, 'CDF' => 5000],     // bon du parrain, après la 1re livraison du filleul
        'min_order' => ['USD' => 10, 'CDF' => 25000],   // panier minimum pour utiliser ces bons
        'valid_days' => 60,                              // durée de validité des bons
        'max_per_month' => 20,                              // bons de parrain au maximum par mois et par personne
    ],

    // Sauvegardes (php artisan backup:run) — voir DEPLOIEMENT.md
    'backup' => [
        'mysqldump' => env('MYSQLDUMP_PATH', 'mysqldump'),   // WAMP : C:\\wamp64\\bin\\mysql\\mysql8.x.x\\bin\\mysqldump.exe
        'keep_days' => (int) env('BACKUP_KEEP_DAYS', 14),
        'disk' => env('BACKUP_DISK'),                     // ex. s3 : copie hors du serveur
    ],

    'notifications' => [
        'admin_every_step' => false,  // l'équipe reçoit chaque étape de chaque commande (sinon : annulations, désistements, réclamations, paiements)
        'drivers_new_order' => true,   // les livreurs disponibles proches sont notifiés d'une commande prête
    ],
];
