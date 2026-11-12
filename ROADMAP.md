# AStore : ce qui est fait et ce qui reste

Dernière mise à jour : 12 novembre 2026

## Fait (backend)

- [x] Inscription et connexion (mot de passe, Google, Apple), rôles client / vendeur / livreur / admin
- [x] Numéro de téléphone vérifié par code WhatsApp
- [x] Catalogue : catégories, produits, images
- [x] Adresses, paniers, commandes, stock réservé pendant le paiement
- [x] Frais : livraison selon la distance, frais client 2 %, commission vendeur 5 %, part de la plateforme sur la livraison 10 %
- [x] Deux devises (USD et CDF), taux de change saisi par l'admin et verrouillé au paiement
- [x] Paiement mobile money (simulé) avec argent bloqué jusqu'à la livraison
- [x] Répartition vendeur / livreur / plateforme, délai de 6 h avant retrait, retraits
- [x] Remboursements avant et après livraison, ajustements de portefeuille par l'admin
- [x] Espèces : plafond par commande, dette du livreur, caution
- [x] Livraison : disponibilité, acceptation, code de remise (vendeur), code de livraison (client)
- [x] Notifications dans l'application et WhatsApp (nouvelle commande, livreur en route avec code, livreur arrivé, plafond d'espèces, anomalie de paiement, code de vérification)
- [x] Statistiques admin / vendeur / livreur
- [x] Tests automatiques (`php artisan test`)
- [x] Notes et avis : vendeurs, clients, livreurs, produits (code livré le 12 novembre, à appliquer et tester)

## Obligatoire avant l'ouverture

- [x] Mot de passe oublié
- [ ] Catégories gérées par l'admin (pour l'instant, seulement par seeder)
- [ ] Modération des produits par l'admin (masquer, supprimer)
- [ ] Images compressées et miniatures (réseau lent)
- [ ] Conditions d'utilisation et confidentialité, avec consentement enregistré
- [ ] Messages d'erreur en français
- [ ] Suppression de compte et export des données
- [ ] Documentation de l'API pour le frontend
- [ ] Brancher le frontend Next.js (`lib/api.ts`, puis les pages une par une)
- [ ] Temps réel (Laravel Reverb), ou interrogation régulière en attendant
- [ ] Hébergement : serveur, HTTPS, sauvegardes de la base, tâches planifiées, suivi des erreurs
- [ ] Compte chez un fournisseur de paiement mobile money (devis, vérification de la société)
- [ ] WhatsApp Business : vérification Meta, modèles de message, modèle d'authentification
- [ ] Google et Apple : comptes développeur et identifiants
- [ ] Cadre légal : société, fiscalité, argent détenu pour les clients (avis d'un juriste)
- [ ] Pilote : une zone, une catégorie, 15 à 30 vendeurs, quelques livreurs de confiance

## Très utile

- [ ] Recherche et filtres (prix, vendeur, proche de moi)
- [ ] Accueil personnalisé (Pour vous, Près de chez vous, Populaires, Récemment vus) et collecte des événements
- [ ] Trafic routier (vert / jaune / rouge) et heure d'arrivée réaliste : test sur le terrain à Kinshasa d'abord
- [ ] Notifications push de l'application mobile
- [ ] Reçu de commande en PDF
- [ ] Photo de preuve à la livraison

## Après les premiers mois

- [ ] IA : assistant de fiche produit, recherche intelligente, aide à la modération
- [ ] Négociation du prix (offres)
- [ ] Discussion client / vendeur
- [ ] Abonnements vendeurs
- [ ] Langues : lingala, swahili
