# AStore : toutes les fonctionnalités

Version du 27 novembre 2026. AStore est une place de marché pour Kinshasa : les boutiques vendent en ligne,
les clients paient par mobile money (ou en espèces), et des livreurs indépendants livrent avec un suivi en direct.

- **Site** : Next.js 16 (`astore-web`), installable sur téléphone comme une application.
- **API** : Laravel 13 (`astore-api`), décrite dans `docs/API.md`.
- **Langues** : français, lingala et swahili ; anglais, portugais et espagnol prêts, à allumer (site et messages envoyés).
- **Villes** : Kinshasa ; d'autres villes de la RDC prêtes à ouvrir (couverture nationale).
- **Devises** : dollar (USD) et franc congolais (CDF), avec un taux de change géré par AStore.

La plupart des fonctions s'allument ou s'éteignent dans **Admin → Paramètres → Fonctionnalités**.
La colonne « Interrupteur » donne le nom technique ; « — » veut dire toujours active.

---

## 1. Les quatre espaces

| Espace | Pour qui | Ce qu'on y fait |
|---|---|---|
| Client | acheteurs | chercher, commander, payer, suivre la livraison, noter, réclamer |
| Vendeur (`/vendeur`) | boutiques et leurs employés | catalogue, commandes, vitrine, statistiques, portefeuille, abonnement, vérification |
| Livreur (`/livreur`) | livreurs indépendants | se mettre disponible, prendre des courses, livrer, gagner, retirer |
| Admin (`/admin`) | équipe AStore | valider, modérer, régler les frais, suivre l'argent, configurer |

---

## 2. Comptes et sécurité

| Fonction | Détail | Interrupteur |
|---|---|---|
| Inscription | client, vendeur ou livreur ; acceptation des CGU et de la politique de confidentialité | — |
| Vérification du téléphone | code par WhatsApp, SMS de secours | — |
| Vérification de l'e-mail | obligatoire pour valider une boutique | — |
| Connexion par code | sans mot de passe, code par WhatsApp/SMS | — |
| Connexion Google / Apple | | `login_google`, `login_apple` |
| Commander sans compte | nom + numéro confirmé par code | `guest_checkout` |
| Mot de passe oublié | code par WhatsApp/SMS | — |
| Double authentification | obligatoire pour l'administration | — |
| Rôles de l'équipe admin | Super Admin + sous-admins aux droits limités, journal d'audit | `admin_roles` |
| Mes données | export JSON, suppression du compte | — |
| Documents légaux | CGU et confidentialité versionnées, éditeur type Word (gras, couleurs, listes…), nouvelle acceptation à chaque version | — |

---

## 3. Catalogue et achat

| Fonction | Détail | Interrupteur |
|---|---|---|
| Catalogue | catégories (icônes), recherche, filtres (prix, note, stock, promotions, distance), tri | — |
| Recherche intelligente | tolère les fautes de frappe, mots en lingala | `ai_search` |
| Fiche produit | photos, variantes (taille, couleur…) avec prix et stock propres, caractéristiques par catégorie, avis | — |
| Promotions | prix barré avec dates de début et de fin | — |
| Nombre de vues | affiché à partir de 10 vues | `product_views` |
| Favoris (produits et boutiques), alerte de retour en stock | | — |
| Accueil personnalisé | « Pour vous », « Près de vous », « Populaires », récemment vus | — |
| Boutiques | page vitrine (logo, bannières, slogan, horaires, contacts), liste des boutiques | `storefront` |
| Partage | lien et image de partage WhatsApp | — |
| Négociation du prix | le client propose un prix, la boutique accepte, refuse ou contre-propose ; prix plancher automatique | `price_offers` |
| Achat groupé entre amis | prix de groupe quand le groupe est complet ; remboursement automatique sinon | `group_buy` |
| Listes d'envies | mariage, anniversaire, naissance : lien partagé, « Offrir », article marqué offert ; livraison chez l'organisateur (adresse cachée) ou chez la personne qui offre | `wishlists` |
| Fenêtre « Bons plans » | les plus fortes remises et les codes que les boutiques choisissent d'afficher ; jamais pendant la commande ni dans les espaces pros | `promo_popup` |

---

## 4. Panier, paiement et livraison

| Fonction | Détail | Interrupteur |
|---|---|---|
| Panier multi-boutiques | une commande par boutique, un seul paiement | — |
| Mobile money | M-Pesa, Orange Money, Airtel Money (via pawaPay) ; relance si échec | — |
| Espèces à la livraison | plafond par commande, réservé aux clients fiables, plafond d'espèces par livreur | réglage `cash` |
| Devises | paiement en USD ou en CDF, conversion au taux du jour (marge facultative) | — |
| Frais | frais de service client (par panier), frais de livraison (base + kilomètre) | réglage `fees` |
| Codes promo | codes AStore (payés par AStore) ou codes boutique (payés par la boutique) | `promo_codes` |
| Adresse sur la carte | position GPS obligatoire pour calculer la livraison | `map_picker` |
| Communes livrées | chaque boutique choisit ses communes | `work_zones` |
| Livraison groupée | un seul livreur pour plusieurs boutiques proches, un seul code, frais réduits | `grouped_delivery` |
| Suivi en direct | position du livreur, heure d'arrivée estimée, trafic | `realtime` |
| Codes de sécurité | code de remise (boutique → livreur), code de livraison (client → livreur) | — |
| Photo de remise, contrôle de position | le livreur doit être chez le client pour terminer | `handover_geofence` |
| Livraison ratée | client absent ou refus : retour à la boutique, livreur payé, remboursement hors frais | — |
| Objets lourds | taille du colis (standard, volumineux, très volumineux), supplément, courses réservées aux livreurs équipés (tricycle, voiture, camionnette) | `heavy_items` |
| Retrait en boutique | sans frais de livraison, remise avec le code du client ; annulation automatique si non retiré (72 h) ; espèces possibles si l'admin l'autorise (la part d'AStore est déduite des gains de la boutique, avec un plafond de dette) | `store_pickup` |
| Livraison par la boutique | pour les gros volumes ; la boutique garde ses frais de livraison ; paiement en ligne | `vendor_delivery` |
| Réservation avec acompte | véhicules, gros équipements : acompte en ligne, visite et remise à la boutique, reste payé sur place ; commission AStore sur le prix complet, dans la limite de l'acompte | `deposit_booking` |
| Reçus | PDF, et par e-mail | — |

---

## 5. Après la commande

| Fonction | Détail | Interrupteur |
|---|---|---|
| Notes | le client note boutique, livreur et produits ; le livreur note le client | — |
| Photos dans les avis | jusqu'à 3 | `review_photos` |
| Réponses des boutiques | publiques, sous l'avis | `review_replies` |
| Réclamations | « Signaler un problème » sous 3 jours, version de la boutique, décision d'AStore, remboursement | `claims` |
| Discussions | client ↔ boutique (numéros masqués pour éviter les ventes hors AStore), équipe admin, équipe de la boutique | `chat_shop`, `chat_admin`, `chat_vendor_team`, `chat_mask_contacts` |
| Alerter l'équipe | bouton d'urgence ; SOS du livreur avec sa position | `team_alerts` |
| Notifications | dans le site, push sur téléphone (Firebase), WhatsApp, e-mail ; son des nouvelles commandes | `sound` |

---

## 6. Fidélité et croissance

| Fonction | Détail | Interrupteur |
|---|---|---|
| Parrainage | bon pour le filleul, bon pour le parrain après sa 1re livraison ; anti-fraude | `referral` |
| Points de fidélité | points à chaque commande livrée, échangés contre un bon d'achat | `loyalty` |
| Abonnement livraison | semaine, mois, 3 mois : livraisons à prix réduit, remise payée par AStore | `delivery_pass` |
| Chiffres publics | vrais chiffres sur les pages publiques au-dessus d'un seuil | `public_stats` |
| Pages publiques | à propos, comment ça marche, FAQ, devenir vendeur / livreur, contact | `contact_form` |

---

## 7. Boutiques

| Fonction | Détail | Interrupteur |
|---|---|---|
| Création de la boutique | nom, description, adresse, position ; validation par AStore | — |
| IA pour la boutique | description, slogan et conseils de vente proposés | `ai_product_assistant` |
| IA pour les fiches produit | à partir d'une photo et de quelques mots | `ai_product_assistant` |
| Modération par IA | signale les fiches douteuses à l'équipe | `ai_moderation` |
| Assistant IA | ouvert à tous, même sans compte : questions sur AStore (visiteur), ses commandes (client), sa boutique et ses conseils (vendeur), ses courses et gains (livreur), l'activité de la plateforme (admin). Limite par compte, par adresse IP pour les visiteurs et plafond commun aux visiteurs ; aucune donnée personnelle envoyée. Bouton déplaçable (glisser, ou flèches du clavier), place mémorisée sur l'appareil | `ai_assistant` |
| Pastilles du menu | nombre de choses à traiter à côté de chaque page (admin : validations, vérifications, inscrits du jour, commandes, alertes, réclamations, messages, retraits échoués, fiches signalées ; vendeur : commandes, stock faible, avis, offres, réclamations). Rafraîchies à chaque page, chaque minute et en temps réel | toujours |
| Commandes | accepter, préparer, prête, refuser ; bon de préparation à imprimer | `picking_slip` |
| Import / export Excel | jusqu'à 500 produits par fichier | `product_import` |
| Statistiques | ventes, panier moyen, meilleurs produits, jours actifs, fidélité ; graphiques | `sales_charts` |
| Rapport de ventes | Excel, et résumé chaque lundi par e-mail | — |
| Alertes de stock bas | au seuil choisi | — |
| Employés | Gérant, Préparateur, Catalogue, sans accès à l'argent ; journal d'activité | `vendor_staff` |
| Portefeuille | ventes nettes de commission, retraits par mobile money | — |
| Abonnements | 4 formules (Gratuit, Starter, Pro, Premium), commission par formule, limites, essai gratuit, paiement par portefeuille ou mobile money, renouvellement automatique, retour au Gratuit | `subscriptions` |
| Vérification (KYB) | « Vendeur Approuvé » (téléphone + position confirmée sur place) et « Vendeur Vérifié » (pièce d'identité, justificatif d'adresse, RCCM, numéro national) ; documents privés, numéros chiffrés, rappel avant expiration | `vendor_kyb` |

---

## 8. Livreurs

| Fonction | Détail | Interrupteur |
|---|---|---|
| Dossier | véhicule, plaque, pièce d'identité, garant ; caution ; validation par AStore | — |
| Disponibilité | position partagée, écran gardé allumé | — |
| Courses proches | gain affiché, trafic, distance ; grosses commandes réservées aux livreurs confirmés | — |
| Zones et horaires | communes et créneaux de travail | `work_zones` |
| Espèces | plafond détenu, alerte, reversement enregistré par l'admin | — |
| Niveaux | Débutant, Confirmé, Expert, Or : retraits plus rapides, courses vues en premier ; note pondérée | `driver_levels` |
| Bonus | heures de pointe et pluie (bouton admin), budget par jour, affichés avant d'accepter | `surge_bonus` |
| Portefeuille | gains, retraits par mobile money | — |

---

## 9. Administration

- **Tableau de bord** : alertes, chiffres, graphique d'activité interactif (7 à 90 jours, commandes, volume, revenus).
- **Validations** : boutiques et livreurs ; vérification des boutiques (KYB).
- **Commandes** : suivi, annulation, retrait du livreur, retour, colis perdu, remboursement après livraison.
- **Finances** : séquestre, revenus, retraits, paiements à vérifier, cautions et espèces des livreurs, ajustements.
- **Catalogue** : catégories et caractéristiques, blocage de produits, avis.
- **Promotions** : codes AStore. **Abonnements** : formules, prix, offrir une période.
- **Bonus et niveaux des livreurs**.
- **Messages** : formulaire de contact, discussions signalées. **Réclamations**.
- **Équipe et journal d'audit**. **Santé du système** (tâches, sauvegardes, services). **Paramètres** (tout ce qui précède).
- **Taux de change** : manuel ou automatique, alerte si périmé.

---

## 10. Langues et villes

| Fonction | Détail | Interrupteur |
|---|---|---|
| Anglais, portugais, espagnol | site et messages envoyés (notifications, SMS, e-mails) ; portugais d'Angola et du Mozambique ; traductions à relire avant d'allumer | `lang_en`, `lang_pt`, `lang_es` |
| Langue choisie automatiquement | à la première visite, la langue du téléphone ou du navigateur si elle est allumée ; le choix fait à la main et celui du compte passent avant ; langue éteinte = français | — |
| Plusieurs villes | chaque boutique et chaque livreur choisit sa ville ; les clients voient les produits de leur ville (sélecteur en haut du site) ; une boutique ne livre que dans sa ville ; un livreur ne voit que les courses de sa ville | `multi_city` |
| Villes ouvertes | Kinshasa, Lubumbashi, Goma, Bukavu, Kisangani, Mbuji-Mayi, Kananga, Matadi, Boma, Kolwezi, Likasi, Kikwit, Bunia, Mbandaka, Kindu, avec leurs communes (à vérifier sur place avant d'ouvrir) | réglage `cities.enabled` |

---

## 11. Technique

| Élément | Détail |
|---|---|
| Temps réel | Laravel Reverb : suivi, notifications, nouvelles courses ; sinon rafraîchissement régulier |
| Mode économie de données | images allégées, cartes à la demande, rafraîchissements espacés |
| Application installable | PWA (Android, iPhone), lien d'application Android |
| Sécurité | token dans un cookie protégé, limites de requêtes, rappels de paiement revérifiés, fichiers privés à liens signés |
| Sauvegardes | base chaque nuit, fichiers chaque semaine, copie hors du serveur |
| Surveillance | Sentry (erreurs), contrôle avant ouverture (`php artisan astore:preflight`) |
| Tâches automatiques | liste dans `docs/API.md`, section 13 |

## Producteurs agricoles

| Fonction | Détail |
|---|---|
| Unités de vente | pièce, kg, g, litre, botte, caisse, sac, lot ; le prix s'applique à une unité |
| Produits frais | date de récolte (« Frais du jour » si récolté aujourd'hui ou hier), mois de saison ; hors saison, le produit reste visible mais ne peut pas être commandé |
| Vente en gros | quantité minimale par commande, prix de gros dès une quantité (appliqué au paiement), jusqu'à 1 000 unités par article |
| Profil producteur | la boutique se déclare producteur avec son lieu de production : badge « Direct producteur » et filtre du catalogue (`producer=1`) |
