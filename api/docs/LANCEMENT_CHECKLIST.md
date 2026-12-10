# AStore — Checklist de lancement du pilote

Cocher chaque ligne (`[x]`) au fur et à mesure. Une section ne commence que lorsque celle qui la bloque est terminée.
Guide technique détaillé : `DEPLOIEMENT.md`.

---

## 1. Société (bloque les sections 2 et 7)

- [ ] RCCM obtenu
- [ ] ID NAT obtenu
- [ ] NIF (numéro d'impôt) obtenu
- [ ] Statuts et pièce d'identité du gérant scannés, en PDF lisible
- [ ] Compte bancaire au nom de la société
- [ ] Comptes Mobile Money marchands (M-Pesa, Airtel Money, Orange Money) si pawaPay le demande
- [ ] Adresse e-mail professionnelle (ex. `contact@astorego.com`)

## 2. Comptes partenaires (avec les documents de la section 1)

- [ ] **pawaPay** : dossier de vérification de l'entreprise déposé
- [ ] pawaPay : compte de production validé, clé de production reçue
- [ ] pawaPay : adresses de rappel (webhooks) déclarées :
  - dépôts : `https://api.astorego.com/api/webhooks/pawapay/deposits`
  - envois : `https://api.astorego.com/api/webhooks/pawapay/payouts`
  - remboursements : `https://api.astorego.com/api/webhooks/pawapay/refunds`
- [ ] pawaPay : adresses IP de rappel copiées dans `PAWAPAY_CALLBACK_IPS`
- [ ] **Meta / WhatsApp Business** : entreprise vérifiée dans Meta Business
- [ ] WhatsApp : numéro dédié à AStore enregistré (pas ton numéro personnel)
- [ ] WhatsApp : modèles de messages approuvés (code de vérification, nouvelle commande, livreur en route, plafond d'espèces, livreur arrivé)
- [ ] WhatsApp : webhook déclaré : `https://api.astorego.com/api/webhooks/whatsapp`
- [ ] **SMS de secours** : envoi réel testé vers Vodacom, Airtel, Orange et Africell ; sinon choisir un fournisseur local
- [ ] **Google Cloud** : facturation activée, clé Maps limitée au domaine `astorego.com`, clé Routes limitée à l'adresse IP du serveur
- [ ] **Firebase** : projet créé, clé Web Push, fichier de service pour le serveur
- [ ] **IA** : clés Gemini et Groq, limite de dépense mensuelle fixée
- [ ] **E-mail sortant** : service SMTP (Brevo, Mailgun…), domaine vérifié (SPF, DKIM)
- [ ] **Sentry** : projet créé, adresse de suivi (DSN) reçue
- [ ] Connexion Google et Apple : configurées, **ou** interrupteurs `login_google` et `login_apple` coupés pour le pilote

## 3. Serveur et domaine

- [ ] Abonnement VPS LWS actif (vérifier la date de fin, payer plusieurs mois d'avance)
- [ ] Serveur à au moins 2 cœurs et 4 Go de RAM
- [ ] Domaine `astorego.com` renouvelé pour au moins 1 an, sur Cloudflare
- [ ] Étapes 1 à 9 de `DEPLOIEMENT.md` faites
- [ ] `php artisan astore:preflight` : aucun point rouge
- [ ] `https://astorego.com`, `https://api.astorego.com/up` et le suivi en direct répondent
- [ ] `APP_DEBUG=false` vérifié (une erreur n'affiche aucun détail technique)
- [ ] Sauvegarde automatique active **et copiée hors du serveur**
- [ ] **Restauration testée** sur une base séparée
- [ ] Surveillance de disponibilité active (alerte par e-mail ou SMS)
- [ ] Accès SSH par clé uniquement, connexion root désactivée
- [ ] Mots de passe et clés rangés dans un gestionnaire de mots de passe, partagés avec personne par WhatsApp

## 4. Juridique et contenu

- [ ] CGU relues par un juriste (paiement, remboursement, responsabilité des vendeurs et des livreurs)
- [ ] Politique de confidentialité relue (données personnelles, position GPS, durée de conservation)
- [ ] Contrat ou conditions des vendeurs : commission, délai de versement, retours
- [ ] Conditions des livreurs : caution, plafond d'espèces, part des frais de livraison (95 %)
- [ ] Mentions légales : nom de la société, RCCM, ID NAT, adresse, contact
- [ ] Documents publiés dans **Admin → Documents légaux**

## 5. Réglages dans l'administration

- [ ] Mot de passe administrateur changé, double authentification activée
- [ ] Comptes de l'équipe créés avec des droits limités (pas tous Super Admin)
- [ ] Taux de change USD/CDF du jour saisi
- [ ] Frais : client 3 % par panier (minimum 0,30 USD / 800 FC), commission vendeur 5 %, plafonds d'espèces (50 USD par commande, 100 USD par livreur)
- [ ] Frais de livraison : prix de base et prix au kilomètre
- [ ] Catégories et icônes vérifiées
- [ ] Ville ouverte : Kinshasa uniquement
- [ ] Langues ouvertes : français et lingala (les autres coupées)
- [ ] **Interrupteurs coupés pour le pilote**, pour garder l'application simple : achat groupé, négociation du prix, réservation avec acompte, langues étrangères, villes supplémentaires (à rallumer une par une après le pilote)
- [ ] Numéro WhatsApp de support affiché sur le site
- [ ] Comptes de test supprimés de la base de production

## 6. Terrain

- [ ] 10 à 20 vendeurs pilotes recrutés (en commençant par ton réseau de vivres frais)
- [ ] Chaque vendeur : boutique créée, vérifiée, au moins 10 produits avec photos et prix
- [ ] 5 à 10 livreurs recrutés, pièces vérifiées, caution reçue, formés à l'application (code de livraison, espèces)
- [ ] Une personne désignée pour le support WhatsApp, avec des horaires annoncés
- [ ] Guide d'une page pour les vendeurs et une pour les livreurs (comment ça marche, qui contacter)
- [ ] Premiers clients identifiés (famille, amis, collègues, clients actuels des vendeurs)

## 7. Essai réel avant ouverture (avec de vrais petits montants)

Sur de vrais téléphones Android, avec la connexion mobile habituelle (pas le Wi-Fi du bureau) :

- [ ] Inscription d'un client, code reçu par WhatsApp
- [ ] Code reçu par SMS quand WhatsApp n'est pas disponible
- [ ] Commande payée avec **M-Pesa** (1 à 2 USD)
- [ ] Commande payée avec **Airtel Money**
- [ ] Commande payée avec **Orange Money**
- [ ] Commande payée en espèces
- [ ] Notification de nouvelle commande reçue par le vendeur (WhatsApp et application)
- [ ] Livreur : acceptation, retrait chez le vendeur, suivi en direct visible par le client
- [ ] Livraison confirmée avec le code donné par le client
- [ ] Argent du vendeur visible dans son portefeuille, après le délai prévu
- [ ] **Retrait réel** du vendeur vers son Mobile Money
- [ ] Remboursement d'une commande annulée, argent revenu chez le client
- [ ] Un paiement abandonné expire bien tout seul
- [ ] Les montants dans **Admin → Finances** correspondent au tableau de bord pawaPay
- [ ] Site installé sur l'écran d'accueil du téléphone, notifications reçues
- [ ] Temps de chargement acceptable sur une connexion lente

## 8. Le jour du lancement

- [ ] Sauvegarde manuelle juste avant : `php artisan backup:run`
- [ ] `PAWAPAY_SANDBOX=false`, puis `php artisan config:cache`
- [ ] WhatsApp et SMS en mode réel
- [ ] Première commande réelle suivie de bout en bout par toi
- [ ] Message d'annonce envoyé aux vendeurs, livreurs et premiers clients

## 9. Pendant le pilote (4 à 8 semaines)

- [ ] Chaque jour : Admin → Santé du système, erreurs Sentry, paiements en attente
- [ ] Chaque semaine : nombre de commandes, clients qui reviennent, vendeurs actifs, livraisons ratées, réclamations
- [ ] Rapprochement hebdomadaire de l'argent : AStore ↔ pawaPay ↔ portefeuilles vendeurs et livreurs
- [ ] Liste des retours des vendeurs, livreurs et clients, avec ce qui a été corrigé
- [ ] Décision à la fin : élargir (plus de vendeurs, nouvelles fonctionnalités allumées) ou corriger d'abord
