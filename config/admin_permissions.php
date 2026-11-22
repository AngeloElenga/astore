<?php

/*
| Permissions des sous-admins (interrupteur « Rôles de l'équipe admin »).
| Le Super Admin a toujours tout. Interrupteur éteint : tous les admins ont tout, comme avant.
*/
return [
    'permissions' => [
        'orders.view'      => 'Voir les commandes',
        'orders.manage'    => 'Annuler une commande, retirer un livreur',
        'claims.manage'    => 'Traiter les réclamations',
        'messages.manage'  => 'Lire et traiter les messages de contact',
        'users.view'       => 'Voir les comptes (clients, vendeurs, livreurs)',
        'users.manage'     => 'Valider ou suspendre des comptes',
        'catalog.manage'   => 'Catégories, produits, signalements de l’IA',
        'reviews.manage'   => 'Modérer les avis',
        'promo.manage'     => 'Codes promo de la plateforme',
        'finance.view'     => 'Voir les finances, retraits, cautions',
        'finance.manage'   => 'Remboursements, retraits, cautions, espèces',
        'fx.manage'        => 'Taux de change',
        'stats.view'       => 'Tableau de bord et statistiques',
        'audit.view'       => 'Journal d’audit',
        'settings.manage'  => 'Paramètres et documents légaux',
    ],

    // Profils prêts à l'emploi (modifiables ensuite permission par permission)
    'profiles' => [
        'support' => [
            'title'       => 'Support client',
            'permissions' => ['orders.view', 'orders.manage', 'claims.manage', 'messages.manage', 'users.view', 'stats.view'],
        ],
        'moderation' => [
            'title'       => 'Modération',
            'permissions' => ['users.view', 'users.manage', 'catalog.manage', 'reviews.manage', 'stats.view'],
        ],
        'finance' => [
            'title'       => 'Finances',
            'permissions' => ['orders.view', 'users.view', 'finance.view', 'finance.manage', 'fx.manage', 'stats.view', 'audit.view'],
        ],
        'operations' => [
            'title'       => 'Opérations livraison',
            'permissions' => ['orders.view', 'orders.manage', 'users.view', 'users.manage', 'finance.view', 'stats.view'],
        ],
        'readonly' => [
            'title'       => 'Lecture seule',
            'permissions' => ['orders.view', 'users.view', 'finance.view', 'stats.view', 'audit.view'],
        ],
    ],
];
