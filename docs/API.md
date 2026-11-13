# API AStore : documentation

Version du 13 novembre 2026. Ce document décrit l'API telle qu'elle a été écrite pendant la construction du backend.
**En cas de doute, la vérité est `php artisan route:list`** : si une route a été placée autrement dans ton projet, c'est elle qui fait foi.

---

## 1. Conventions

### Adresse et en-têtes

| | |
|---|---|
| Adresse de base (local) | `http://localhost:8000/api` |
| Variable Next.js | `NEXT_PUBLIC_API_URL=http://localhost:8000/api` |
| En-têtes à envoyer | `Accept: application/json`, `Content-Type: application/json` (sauf envoi de fichiers : `multipart/form-data`) |
| Authentification | `Authorization: Bearer <token>` |

Le token est renvoyé par l'inscription et la connexion. Le garder côté client et l'envoyer sur chaque requête protégée.
Les routes publiques acceptent aussi le token : s'il est présent, la réponse est personnalisée (accueil, historique).

### Formats

| Élément | Format |
|---|---|
| Noms des champs envoyés | `snake_case` (`payment_method`, `address_id`) |
| Noms des champs reçus | `camelCase` (`paymentMethod`, `createdAt`). Exception : `GET/PUT /admin/settings` renvoie les clés du fichier de réglages (`snake_case`) |
| Dates | Texte ISO 8601 : `2026-11-13T14:05:00+01:00` |
| Montants | Nombres (`35`, `25000`). Toujours accompagnés de leur devise |
| Devises | `USD` ou `CDF`. Jamais additionnées entre elles |
| Téléphones | Accepte `+243 81 234 5678`, `0812345678`… ; stocké en `243812345678` |
| Identifiants | Nombres, sauf `checkout.id`, `payment.id`, `payout.id` (UUID en texte) |

### Pagination

Les listes paginées renvoient :

```json
{
  "data": [ ... ],
  "links": { "first": "...", "last": "...", "prev": null, "next": "..." },
  "meta": { "current_page": 1, "last_page": 4, "per_page": 12, "total": 45 }
}
```

Page suivante : `?page=2`. Les listes **non paginées** (catégories, adresses…) renvoient directement un tableau, **sans** clé `data`.

### Erreurs

| Code | Signification | Que faire côté frontend |
|---|---|---|
| `401` | Non connecté ou token expiré | Rediriger vers la connexion |
| `403` | Connecté mais pas le droit | Message « accès interdit », ou voir le champ `code` ci-dessous |
| `404` | Introuvable (ou caché, ex. produit bloqué) | Page « introuvable » |
| `409` | Action impossible dans l'état actuel (déjà acceptée, plus disponible…) | Afficher `message`, rafraîchir les données |
| `422` | Données invalides | Afficher `errors` champ par champ |
| `429` | Trop de requêtes | Réessayer plus tard |
| `500` | Erreur serveur | Message générique |

Format d'une erreur de validation (`422`) :

```json
{
  "message": "Le champ téléphone est obligatoire.",
  "errors": { "phone": ["Le champ téléphone est obligatoire."] }
}
```

### Codes spéciaux à gérer

| `code` dans la réponse | Statut | Signification | Action |
|---|---|---|---|
| `phone_not_verified` | 403 | Numéro non vérifié | Écran de vérification par code WhatsApp |
| `terms_not_accepted` | 403 | Nouvelles conditions à accepter (`pending` : liste) | Afficher les documents, puis `POST /me/legal/accept` |
| `signup_required` | 422 | Connexion Google/Apple : inscription à compléter (`termsRequired`) | Formulaire téléphone + rôle + cases à cocher, puis renvoyer `POST /auth/social` |
| `account_exists` | 409 | Un compte avec mot de passe a déjà cet email | Proposer la connexion par mot de passe |

### Limites de requêtes

Connexion 5/min, inscription 5/min, Google/Apple 10/min, mot de passe oublié 10/min, vérification de code 10/min,
position du livreur 30/min, codes de remise et de livraison 6/min, export de données 3/heure. Au-delà : `429`.

### Interrogation régulière (en attendant le temps réel)

| Écran | Route | Fréquence conseillée |
|---|---|---|
| Paiement en cours | `GET /checkouts/{id}` | toutes les 3 s, jusqu'à `paid`, `expired` ou paiement `failed` |
| Suivi de commande (client) | `GET /orders/{id}` | toutes les 10 s pendant la livraison |
| Cloche de notifications | `GET /notifications/unread-count` | toutes les 30 s |
| Liste des courses (livreur) | `GET /driver/orders/available` | toutes les 15 s |
| Position du livreur | `POST /driver/location` | toutes les 15 à 30 s pendant le service |

---

## 2. Listes de valeurs

| Liste | Valeurs |
|---|---|
| Rôles | `client`, `vendeur`, `livreur`, `admin` |
| Statut de commande | `en_attente`, `acceptee`, `en_preparation`, `prete`, `en_livraison`, `livree`, `annulee` |
| Paiement d'une commande | `unpaid`, `paid`, `cash_due`, `refunded` |
| Statut d'un panier à payer | `pending_payment`, `paid`, `cash_due`, `expired` |
| Statut d'un paiement | `pending`, `succeeded`, `failed`, `expired`, `review`, `refunded` |
| Statut de livraison | `acceptee`, `en_cours`, `arrivee`, `confirmee`, `annulee` (`assignee` : réservé) |
| Moyens de paiement | `mobile_money`, `cash` |
| Opérateurs | `orange_money`, `mpesa`, `airtel_money` |
| Véhicules | `velo`, `moto`, `voiture`, `camionnette` |
| Pièces d'identité | `carte_electeur`, `passeport`, `permis_conduire` |
| Versements | type `refund`, `vendor`, `driver` ; statut `pending`, `processing`, `succeeded`, `failed` |
| Trafic | `green`, `yellow`, `red`, ou `null` (pas de données) |
| Documents légaux | `terms`, `privacy` |

---

## 3. Objets principaux

### Utilisateur (`user`)

```json
{
  "id": 7, "name": "Jean", "email": "jean@exemple.com", "phone": "243812345678",
  "role": "client", "avatar": null, "isActive": true,
  "phoneVerified": true, "whatsappOptIn": true, "pushEnabled": true,
  "legalPending": [],
  "vendorProfile": null, "driverProfile": null,
  "createdAt": "2026-11-13T10:00:00+01:00"
}
```

`legalPending` n'apparaît que pour la personne elle-même. `vendorProfile` et `driverProfile` sont remplis selon le rôle
(dont `isValidated` : tant que c'est `false`, le vendeur ou le livreur ne peut pas travailler).

### Produit (`product`)

```json
{
  "id": 12, "name": "Sac de riz 25 kg", "description": "...",
  "price": 35, "currency": "USD", "stock": 40, "isActive": true,
  "images": ["http://.../products/12/abc.webp"],
  "thumbnails": ["http://.../products/12/abc_thumb.webp"],
  "category": { "id": 1, "name": "Alimentation", "slug": "alimentation", "isActive": true, "position": 0 },
  "vendor": { "id": 3, "name": "Boutique Démo", "rating": { "average": 4.6, "count": 18 } },
  "rating": { "average": 4.8, "count": 9 },
  "blocked": false,
  "distanceKm": 1.2,
  "createdAt": "..."
}
```

`blockedReason` : seulement pour le vendeur du produit et l'admin. `distanceKm` : seulement avec une recherche « près de moi ».

### Commande (`order`)

```json
{
  "id": 55, "orderNumber": "CMD-261113-AB12C", "checkoutId": "uuid",
  "status": "en_livraison", "paymentStatus": "paid",
  "currency": "USD", "paymentCurrency": "CDF", "chargeAmount": 117572,
  "items": [{ "id": 1, "productId": 12, "name": "Sac de riz 25 kg", "quantity": 1, "unitPrice": 35, "total": 35 }],
  "deliveryAddress": { "street": "...", "district": "Limete", "city": "Kinshasa", "postalCode": null, "country": "RDC",
                       "location": { "latitude": -4.3667, "longitude": 15.35 } },
  "distanceKm": 9.1,
  "subtotal": 35, "deliveryFee": 5.5, "serviceFee": 0.7, "total": 41.2,
  "refundedAmount": 0,
  "notes": null,
  "vendor": { "id": 3, "name": "..." },
  "client": { "id": 7, "name": "...", "phone": "...", "rating": { ... } },
  "driver": { "id": 9, "name": "...", "phone": "...", "rating": { ... } },
  "pickup": { "businessName": "...", "street": "...", "district": "...", "city": "...", "location": { ... } },
  "delivery": { "...": "objet livraison" },
  "statusHistory": [{ "status": "acceptee", "note": null, "at": "..." }],
  "traffic": { "level": "yellow", "source": "google" },
  "estimatedDelivery": "...",
  "createdAt": "...", "updatedAt": "..."
}
```

Champs visibles selon la personne :

| Champ | Qui le voit |
|---|---|
| `deliveryCode` (code de livraison) | le **client** seulement |
| `pickupCode` (code de remise) | le **vendeur** et l'admin |
| `commissionAmount`, `vendorNet` | le vendeur et l'admin |
| `driverEarning` | les livreurs et l'admin |
| `client` (avec téléphone) | le vendeur, le livreur et l'admin |
| `pickupDistanceKm` | dans la liste des courses disponibles du livreur |

### Livraison (`delivery`)

```json
{
  "id": 4, "status": "en_cours",
  "acceptedAt": "...", "startedAt": "...", "arrivedAt": null, "completedAt": null,
  "driver": { "id": 9, "name": "...", "phone": "...", "vehicleType": "moto" },
  "currentLocation": { "latitude": -4.34, "longitude": 15.32, "updatedAt": "..." },
  "hasProofPhoto": false, "etaUpdatedAt": "...",
  "order": { "...": "objet commande" }
}
```

`currentLocation` n'existe que pendant la livraison.

### Panier à payer (`checkout`)

```json
{
  "id": "uuid", "status": "pending_payment",
  "paymentMethod": "mobile_money", "paymentCurrency": "CDF", "exchangeRate": 2800,
  "subtotal": 123000, "deliveryFee": 15000, "clientFee": 2460, "total": 140460,
  "expiresAt": "...", "paidAt": null,
  "payment": { "id": "uuid", "status": "pending", "operator": "mpesa", "failureReason": null },
  "orders": [ "...objets commande..." ]
}
```

Un panier peut créer **plusieurs commandes** (une par vendeur et par devise de produit), payées en une seule fois.

---

## 4. Parcours principaux

### Inscription

1. `POST /register` → `user` + `token`. Un code WhatsApp part automatiquement.
2. `POST /me/phone/verify` avec le code → `phoneVerified: true`. Renvoyer un code : `POST /me/phone/verification` (1 par minute).
3. Vendeur : `PUT /vendor/profile`. Livreur : `PUT /driver/profile`. Puis attendre la validation par l'admin (`isValidated`).

### Commande et paiement

1. Le panier vit dans le frontend. Au passage en caisse : `POST /checkouts`.
2. Mobile money : le client approuve la demande sur son téléphone. Le frontend interroge `GET /checkouts/{id}` toutes les 3 s.
   - `paid` : succès, afficher les commandes.
   - `payment.status = failed` : proposer de réessayer avec `POST /checkouts/{id}/payments` (même délai).
   - `expired` (15 min) : commandes annulées, stock remis.
3. Espèces : le panier est `cash_due` tout de suite, les commandes partent chez le vendeur.

### Vie d'une commande

| Étape | Qui | Route |
|---|---|---|
| Accepter | vendeur | `POST /vendor/orders/{id}/accept` |
| Préparer | vendeur | `POST /vendor/orders/{id}/prepare` |
| Prête | vendeur | `POST /vendor/orders/{id}/ready` |
| Accepter la course | livreur | `POST /driver/orders/{id}/claim` |
| Récupérer (code de remise donné par le vendeur) | livreur | `POST /driver/deliveries/{id}/pickup` |
| Arrivé chez le client | livreur | `POST /driver/deliveries/{id}/arrived` |
| Photo de preuve (si demandée) | livreur | `POST /driver/deliveries/{id}/proof` |
| Remise (code de livraison donné par le client) | livreur | `POST /driver/deliveries/{id}/confirm` |
| Noter | tous | `POST /orders/{id}/ratings` |

À l'écran du client, à côté du code de livraison : « Ne donnez ce code qu'**après** avoir reçu votre colis ».

---

## 5. Routes publiques

### Compte

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/register` | `name`, `email`, `phone`, `password`, `password_confirmation`, `role`? (`client` par défaut, `vendeur`, `livreur`), `accept_whatsapp` (obligatoire pour vendeur et livreur), `accept_terms` (obligatoire si des conditions sont publiées) | 201 `{ user, token }` |
| POST | `/login` | `email`, `password` | 200 `{ user, token }` ; 403 si compte désactivé |
| POST | `/auth/social` | `provider` (`google`/`apple`), `id_token`, `name`?, `role`?, `phone`?, `accept_whatsapp`?, `accept_terms`? | 200/201 `{ user, token }`, ou 422 `signup_required`, ou 409 `account_exists` |
| POST | `/auth/forgot-password` | `phone` | 200 `{ sent: true }` (même réponse si le numéro n'existe pas) |
| POST | `/auth/reset-password` | `phone`, `code` (6 chiffres), `password`, `password_confirmation` | 200 ; toutes les connexions sont coupées |

### Catalogue

| Méthode | Route | Paramètres | Réponse |
|---|---|---|---|
| GET | `/categories` | | tableau de catégories actives (`productCount`) |
| GET | `/categories/{id}` | | catégorie |
| GET | `/products` | voir ci-dessous | liste paginée (12) de produits |
| GET | `/products/{id}` | | produit ; 404 si invisible |
| GET | `/products/{id}/reviews` | `page` | avis (`score`, `comment`, `author` = prénom) |
| GET | `/vendors/{id}` | | page boutique : `businessName`, `description`, `city`, `district`, `rating`, `productsCount`, `reviews` |
| GET | `/home` | `lat`, `lng` (facultatifs) | `forYou`, `nearYou`, `popular`, `recentlyViewed`, `needsPreferences` |
| GET | `/exchange-rate` | | `{ usdToCdf, updatedAt, isStale }` ; 404 si aucun taux |
| GET | `/legal/{type}` | `terms` ou `privacy` | `{ type, version, content, publishedAt }` |

Paramètres de `GET /products` :

| Paramètre | Exemple | Rôle |
|---|---|---|
| `search` | `sac riz` | tous les mots doivent apparaître (nom, description, catégorie) |
| `category`, `vendor` | `3` | filtrer par catégorie ou vendeur |
| `currency` | `USD` | obligatoire avec `min_price` ou `max_price` |
| `min_price`, `max_price` | `10`, `50` | |
| `in_stock` | `1` | |
| `min_rating` | `4` | |
| `lat`, `lng`, `radius_km` | `-4.32`, `15.31`, `5` | près de moi (rayon facultatif, 50 km maximum) |
| `sort` | `newest` (défaut), `price_asc`, `price_desc`, `rating`, `popular`, `nearest` (exige `lat`/`lng`) | |

---

## 6. Routes de toute personne connectée

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/me` | | `user` |
| POST | `/logout` | | 200 (le token est supprimé) |
| PATCH | `/me/password` | `current_password`, `password`, `password_confirmation` | 200 (les autres appareils sont déconnectés) |
| POST | `/me/phone/verification` | | envoie un code WhatsApp |
| POST | `/me/phone/verify` | `code` | `{ phoneVerified: true }` |
| PATCH | `/me/phone` | `phone` | le numéro redevient non vérifié |
| POST | `/me/social` | `provider`, `id_token` | lie Google ou Apple au compte |
| PATCH | `/me/notifications` | `whatsapp`?, `push`? | `{ whatsapp, push }` |
| POST | `/me/devices` | `token`, `platform` (`android`/`ios`/`web`) | 204 ; à chaque ouverture de l'application |
| DELETE | `/me/devices` | `token` | 204 ; à la déconnexion |
| POST | `/me/legal/accept` | | accepte les dernières versions |
| GET | `/me/preferences/categories` | | `{ categoryIds }` |
| PUT | `/me/preferences/categories` | `category_ids` (3 à 8) | |
| DELETE | `/me/history` | | 204 ; efface l'historique de navigation |
| POST | `/events` | `type` (`cart_add`), `product_id` | 204 ; à l'ajout au panier |
| GET | `/me/export` | | fichier JSON de toutes ses données |
| DELETE | `/me` | `confirmation` (`SUPPRIMER`), `current_password` (sauf comptes Google/Apple) | anonymise le compte ; 422 si quelque chose est en cours |
| GET | `/notifications` | `unread`, `page` | liste paginée (`type`, `title`, `body`, `data`, `read`) |
| GET | `/notifications/unread-count` | | `{ count }` |
| POST | `/notifications/read-all` | | 204 |
| POST | `/notifications/{id}/read` | | notification |
| GET | `/orders/{id}/ratings` | | `{ role, given, pending: { open, targets, products } }` |
| POST | `/orders/{id}/ratings` | `ratings`: `[{ target, score, comment? }]`, `products`: `[{ product_id, score, comment? }]` | 201 ; 7 jours après la livraison |
| GET | `/orders/{id}/receipt` | | fichier PDF (client, vendeur, admin) |
| GET | `/orders/{id}/proof-photo` | | image (client, livreur, admin) |

---

## 7. Client

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/addresses` | | tableau d'adresses (la défaut en premier) |
| POST | `/addresses` | `label`, `street`, `district`?, `city`, `postal_code`?, `country`?, `latitude`?, `longitude`?, `is_default`? | 201 |
| GET / PUT / DELETE | `/addresses/{id}` | | |
| POST | `/checkouts` | `address_id`, `items`: `[{ product_id, quantity }]`, `notes`?, `payment_method`, `payment_currency`, `operator` + `phone` (mobile money) | 201 `checkout` ; exige numéro vérifié et conditions acceptées |
| GET | `/checkouts/{id}` | | `checkout` |
| POST | `/checkouts/{id}/payments` | `operator`, `phone` | relance après un échec |
| GET | `/orders` | `status`, `page` | liste paginée (10) |
| GET | `/orders/{id}` | | `order` (avec `deliveryCode`) |
| POST | `/orders/{id}/cancel` | `reason`? | seulement `en_attente` et déjà payée ; remboursement automatique |

L'adresse de livraison doit avoir une position GPS pour commander (sinon 422).

---

## 8. Vendeur (`/vendor/...`)

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/vendor/profile` | | profil boutique (404 si absent) |
| PUT | `/vendor/profile` | `business_name`, `business_description`?, `street`, `district`?, `city`, `latitude`, `longitude` | |
| GET | `/vendor/products` | `page` | ses produits (même désactivés ou bloqués) |
| POST | `/vendor/products` | `category_id`, `name`, `description`, `price`, `currency`, `stock`, `is_active`? | 201 |
| GET / PUT / DELETE | `/vendor/products/{id}` | | |
| POST | `/vendor/products/{id}/images` | `multipart` : `images[]` (jpg, png, webp, 5 Mo, 5 images max) | 201 produit |
| DELETE | `/vendor/products/{id}/images/{imageId}` | | 204 |
| GET | `/vendor/orders` | `status`, `page` | commandes payées ou en espèces |
| GET | `/vendor/orders/{id}` | | `order` (avec `pickupCode`) |
| POST | `/vendor/orders/{id}/accept` · `/prepare` · `/ready` | | `order` ; 409 si l'étape n'est pas possible |
| POST | `/vendor/orders/{id}/cancel` | `reason` (obligatoire) | jusqu'à `en_preparation` |
| GET | `/vendor/stats` | `from`, `to` (dates) | commandes, revenus par devise (`sales`, `commissions`, `net`), produits, meilleures ventes |
| GET | `/vendor/wallet` | | `balances.USD/CDF: { available, pending }`, `entries` |
| GET | `/vendor/payouts` | | historique des retraits |
| POST | `/vendor/payouts` | `currency`, `amount`, `operator`, `phone` | 201 ; minimum 5 USD ou 14 000 FC |

Portefeuille et retraits : vendeur validé, numéro vérifié, conditions acceptées.

---

## 9. Livreur (`/driver/...`)

Tout, sauf le profil, exige un livreur validé, un numéro vérifié et des conditions acceptées.

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/driver/profile` | | profil livreur |
| PUT | `/driver/profile` | `vehicle_type`, `license_plate`?, `id_document_type`, `id_document_number`, `guarantor_name`, `guarantor_phone` | |
| PATCH | `/driver/availability` | `is_available`, `latitude` + `longitude` (obligatoires pour passer disponible) | 409 si livraison en cours au passage hors ligne |
| POST | `/driver/location` | `latitude`, `longitude` | 204 |
| GET | `/driver/orders/available` | | courses prêtes dans le rayon, les plus proches d'abord (`pickupDistanceKm`, `driverEarning`) |
| GET | `/driver/orders/{id}/route` | | `toPickup` et `toClient` : `{ distanceKm, minutes, level, source }` |
| POST | `/driver/orders/{id}/claim` | | 201 `delivery` ; 409 si déjà prise, trop de livraisons, trop d'espèces, ou grosse commande réservée aux livreurs confirmés |
| GET | `/driver/deliveries` | `active`, `page` | ses livraisons |
| GET | `/driver/deliveries/{id}` | | `delivery` |
| POST | `/driver/deliveries/{id}/pickup` | `code` (code de remise du vendeur) | `delivery` `en_cours` |
| POST | `/driver/deliveries/{id}/arrived` | | `arrivee` ; prévient le client |
| POST | `/driver/deliveries/{id}/proof` | `multipart` : `photo` | `hasProofPhoto: true` |
| POST | `/driver/deliveries/{id}/confirm` | `code` (code de livraison du client) | `confirmee` ; l'argent est réparti |
| POST | `/driver/deliveries/{id}/release` | | 204 ; seulement avant la récupération |
| GET | `/driver/stats` | `from`, `to` | livraisons, distance, gains |
| GET | `/driver/wallet` | | `balances.USD/CDF: { available, pending, cashOwed }` |
| GET / POST | `/driver/payouts` | comme le vendeur | |

---

## 10. Administration (`/admin/...`)

| Méthode | Route | Corps / paramètres |
|---|---|---|
| GET / PUT | `/admin/settings` | blocs `fees`, `fx`, `payment`, `cash`, `payout`, `driver`, `reviews`, `history`, `routing`, `delivery` (modifier une seule valeur suffit) |
| GET | `/admin/stats` | `from`, `to` |
| GET | `/admin/users` | `role`, `status` (`active`/`inactive`), `validation=pending`, `search` |
| GET | `/admin/users/{id}` | |
| PATCH | `/admin/users/{id}` | `is_active`?, `is_validated`? (livreur : dossier, caution et numéro vérifié exigés) |
| GET | `/admin/orders` | `status`, `currency`, `vendor_id`, `client_id`, `search`, `from`, `to` |
| GET | `/admin/orders/{id}` | |
| POST | `/admin/orders/{id}/cancel` | `reason` |
| POST | `/admin/orders/{id}/unassign-driver` | avant la récupération seulement |
| POST | `/admin/orders/{id}/refund-after-delivery` | `vendor_amount`, `driver_amount`, `platform_amount`, `reason`, `operator`?, `phone`? |
| GET / POST | `/admin/exchange-rates` | `rate` (FC pour 1 USD), `confirm` (si écart de plus de 10 %) |
| GET | `/admin/finance` | séquestre, revenus, sommes dues, espèces et cautions des livreurs |
| GET | `/admin/payouts` | `status`, `type` |
| POST | `/admin/payouts/{id}/retry` | remboursements échoués |
| GET | `/admin/payments/review` | paiements à examiner |
| POST | `/admin/payments/{id}/refund` | |
| POST | `/admin/drivers/{id}/cash-remittances` | `currency`, `amount`, `note`? |
| POST | `/admin/drivers/{id}/deposit` · `/deposit/deduct` · `/deposit/return` | `currency`, `amount`, `note`? |
| GET / POST | `/admin/adjustments` | `user_id`, `currency`, `amount` (négatif = débit), `reason`, `order_id`? |
| GET | `/admin/ratings` | `ratee_id`, `max_score`, `hidden` |
| PATCH | `/admin/ratings/{id}` · `/admin/product-reviews/{id}` | `hidden` |
| GET / POST | `/admin/categories` | `name`, `slug`?, `icon`?, `description`?, `is_active`?, `position`? |
| PATCH / DELETE | `/admin/categories/{id}` | suppression refusée (409) si la catégorie a des produits |
| GET | `/admin/products` | `search`, `vendor_id`, `category_id`, `status` (`blocked`/`active`/`inactive`) |
| POST | `/admin/products/{id}/block` · `/unblock` | `reason` (pour bloquer) |
| DELETE | `/admin/products/{id}` | |
| POST | `/admin/legal` | `type`, `content` : publie une nouvelle version |

---

## 11. Services externes

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/webhooks/payments` | Résultat d'un paiement envoyé par le fournisseur. Signature `X-Signature` (HMAC SHA-256 du corps avec `PAYMENT_WEBHOOK_SECRET`). Corps : `reference` (id du paiement), `status` (`succeeded`/`failed`), `amount`, `currency` |
| GET / POST | `/webhooks/whatsapp` | Vérification de l'adresse par Meta, puis statuts des messages. Signature `X-Hub-Signature-256` |
| POST | `/dev/payments/{id}/simulate` | **Local uniquement** : simule l'opérateur. `outcome` (`succeeded`/`failed`), `amount`? |

---

## 12. Tâches automatiques

À faire tourner en local avec `php artisan schedule:work`, et sur le serveur avec une tâche lancée chaque minute (`php artisan schedule:run`).

| Commande | Fréquence | Rôle |
|---|---|---|
| `payments:expire` | chaque minute | annule les paniers non payés à temps |
| `payouts:process` | chaque minute | envoie remboursements et retraits |
| `whatsapp:send` | chaque minute | envoie ou relance les messages WhatsApp |
| `astore:prune` | chaque jour à 3 h 10 | efface l'historique et les photos de preuve anciens |
| `routing:check --from=lat,lng --to=lat,lng` | à la main | test terrain du trafic |