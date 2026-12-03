# API AStore : documentation

Version du 26 novembre 2026. Ce document décrit l'API Laravel (`astore-api`) utilisée par le site Next.js (`astore-web`).
**En cas de doute, la vérité est `php artisan route:list`** : si une route diffère de ce document, c'est le code qui fait foi.

Sommaire : 1. Conventions · 2. Listes de valeurs · 3. Objets principaux · 4. Parcours · 5. Routes publiques ·
6. Toute personne connectée · 7. Client · 8. Vendeur · 9. Livreur · 10. Administration · 11. Services externes ·
12. Temps réel · 13. Tâches automatiques

---

## 1. Conventions

### Adresse et en-têtes

| | |
|---|---|
| Adresse de base (local) | `http://localhost:8000/api` |
| Variable Next.js (côté serveur) | `API_URL=http://localhost:8000/api` |
| En-têtes à envoyer | `Accept: application/json`, `Content-Type: application/json` (fichiers : `multipart/form-data`) |
| Authentification | `Authorization: Bearer <token>` |
| Langue des messages | `X-Locale: fr` \| `ln` \| `sw` \| `en` \| `pt` \| `es` (notifications, SMS et e-mails traduits). `en`, `pt`, `es` seulement si leur interrupteur est allumé (`lang_en`, `lang_pt`, `lang_es`), sinon français. Sans `X-Locale`, la langue du navigateur (`Accept-Language`) sert pour la requête, sans être mémorisée sur le compte |
| Ville du visiteur | `X-City: Lubumbashi` (ou paramètre `city`) : produits, boutiques, accueil et « Bons plans » de cette ville. Pris en compte seulement si `multi_city` est allumé ; ville absente ou fermée = Kinshasa |

Le site ne parle jamais directement à l'API depuis le navigateur : il passe par le pont **`/bff/...`** de Next.js,
qui garde le token dans un cookie protégé (`httpOnly`) et l'ajoute à chaque requête.
Les routes publiques acceptent aussi le token : s'il est présent, la réponse est personnalisée.

### Formats

| Élément | Format |
|---|---|
| Champs envoyés | `snake_case` (`payment_method`, `address_id`) |
| Champs reçus | `camelCase` (`paymentMethod`, `createdAt`). Exception : `GET/PUT /admin/settings` (clés du fichier de réglages) |
| Dates | ISO 8601 : `2026-11-26T14:05:00+01:00` (heure de Kinshasa) |
| Montants | Nombres (`35`, `25000`), toujours avec leur devise |
| Devises | `USD` ou `CDF`. Jamais additionnées entre elles |
| Téléphones | Accepte `+243 81 234 5678`, `0812345678`… ; stocké `243812345678` |
| Identifiants | Nombres, sauf `checkout.id`, `payment.id`, `payout.id` (UUID) |

### Listes et pagination

Les listes paginées renvoient `{ data, links, meta }` (page suivante : `?page=2`).
Les listes **non paginées** renvoient directement un tableau, **sans** clé `data` (ex. `GET /addresses`,
`GET /driver/orders/available`), sauf mention `{ data: [...] }` dans les tableaux ci-dessous.

### Erreurs

| Code | Signification | Côté site |
|---|---|---|
| `401` | Non connecté ou token expiré | Retour à la connexion |
| `403` | Pas le droit (voir `code` ci-dessous) | Message ou écran adapté |
| `404` | Introuvable, ou **fonctionnalité éteinte** par l'admin | Page « introuvable » / masquer le bouton |
| `409` | Action impossible dans l'état actuel | Afficher `message`, rafraîchir |
| `422` | Données invalides : `{ message, errors: { champ: [..] } }` | Afficher champ par champ |
| `429` | Trop de requêtes | Réessayer plus tard |
| `503` | Service externe indisponible (IA, paiement…) | Message, réessayer |

| `code` | Statut | Signification | Action |
|---|---|---|---|
| `phone_not_verified` | 403 | Numéro non vérifié | Écran de code WhatsApp/SMS |
| `terms_not_accepted` | 403 | Nouvelles conditions à accepter | Documents puis `POST /me/legal/accept` |
| `two_factor_required` | 403 | Admin sans double authentification | Écran 2FA |
| `plan_required` | 403 | Fonction non incluse dans la formule de la boutique | Proposer les formules |
| `permission_denied` | 403 | Sous-admin sans la permission demandée | Message « accès interdit » |
| `staff_forbidden` | 403 | Employé de boutique hors de son rôle | Masquer l'écran |
| `signup_required` | 422 | Google/Apple : inscription à compléter | Formulaire puis `POST /auth/social` |
| `account_exists` | 409 | Un compte avec mot de passe a déjà cet email | Connexion par mot de passe |

### Fonctionnalités activables

`GET /features` renvoie les interrupteurs (`{ "loyalty": false, ... }`). Une route d'une fonction éteinte répond **404**.
Le site lit ces interrupteurs pour afficher ou cacher menus et boutons (liste : voir `FONCTIONNALITES.md`).

---

## 2. Listes de valeurs

| Liste | Valeurs |
|---|---|
| Rôles | `client`, `vendeur`, `livreur`, `admin` |
| Statut de commande | `en_attente`, `acceptee`, `en_preparation`, `prete`, `en_livraison`, `livree`, `annulee` |
| Mode de remise (`fulfillment`) | `driver` (livreur AStore), `pickup` (retrait en boutique), `vendor` (la boutique livre) |
| Taille du colis (`sizeClass`) | `standard`, `bulky` (volumineux), `xl` (très volumineux) |
| Paiement d'une commande | `unpaid`, `paid`, `cash_due`, `refunded` |
| Panier à payer | `pending_payment`, `paid`, `cash_due`, `expired` |
| Paiement | `pending`, `succeeded`, `failed`, `expired`, `review`, `refunded` |
| Livraison | `acceptee`, `en_cours`, `arrivee`, `confirmee`, `retour`, `annulee` |
| Moyens de paiement | `mobile_money`, `cash` (et portefeuille pour les abonnements des boutiques) |
| Opérateurs | `orange_money`, `mpesa`, `airtel_money`, `afrimoney` (selon le fournisseur) |
| Véhicules | `velo`, `moto`, `tricycle`, `voiture`, `camionnette` |
| Pièces d'identité | `carte_electeur`, `passeport`, `permis_conduire` |
| Vérification boutique | niveau `unverified` / `simplified` (Vendeur Approuvé) / `official` (Vendeur Vérifié) ; dossier `pending`, `approved`, `rejected` |
| Formules d'abonnement | `free`, `starter`, `pro`, `premium` ; périodes `weekly`, `monthly`, `yearly` |
| Abonnement livraison | périodes `weekly`, `monthly`, `quarterly` |
| Occasions (listes d'envies) | `wedding`, `birthday`, `birth`, `other` |
| Trafic | `green`, `yellow`, `red`, `null` |
| Documents légaux | `terms`, `privacy` |
| Langues | `fr`, `ln` (lingala), `sw` (swahili) |

---

## 3. Objets principaux

### Utilisateur

```json
{
  "id": 7, "name": "Jean", "email": "jean@exemple.com", "phone": "243812345678",
  "role": "client", "avatar": null, "isActive": true,
  "phoneVerified": true, "emailVerified": true, "whatsappOptIn": true, "pushEnabled": true,
  "legalPending": [], "twoFactorEnabled": false, "locale": "fr",
  "vendorProfile": null, "driverProfile": null,
  "staffOf": null, "permissions": [],
  "createdAt": "..."
}
```

`staffOf` : employé d'une boutique (`vendorId`, `businessName`, `role` = `manager` / `preparer` / `catalog`, `areas`).
`permissions` : droits d'un sous-admin (si les rôles de l'équipe admin sont activés).

### Produit

```json
{
  "id": 12, "name": "Sac de riz 25 kg", "description": "...",
  "price": 35, "finalPrice": 30, "salePrice": 30, "saleEndsAt": "...", "currency": "USD",
  "stock": 40, "isActive": true, "hasVariants": false, "variants": [], "defaultVariantId": null,
  "images": ["..."], "thumbnails": ["..."], "specs": { "poids": "25" },
  "category": { "id": 1, "name": "Alimentation", "slug": "alimentation" },
  "vendor": { "id": 3, "name": "Boutique Démo", "rating": { "average": 4.6, "count": 18 }, "verification": "simplified" },
  "rating": { "average": 4.8, "count": 9 },
  "negotiable": false, "groupBuy": null,
  "sizeClass": "standard", "depositPercent": null, "deposit": null,
  "views": 120, "distanceKm": 1.2, "createdAt": "..."
}
```

- `groupBuy` : `{ price, size, hours }` si l'achat groupé est proposé.
- `deposit` : `{ percent, amount }` si le produit se réserve avec acompte (véhicule…).
- Réservés au vendeur du produit et à l'admin : `blockedReason`, `lowStockAlert`, `autoAcceptPrice`, `aiFlag`.

### Commande

```json
{
  "id": 55, "orderNumber": "CMD-261126-AB12C", "checkoutId": "uuid",
  "status": "en_livraison", "paymentStatus": "paid",
  "fulfillment": "driver", "sizeClass": "standard", "isDeposit": false, "balanceDue": null,
  "currency": "USD", "paymentCurrency": "CDF", "chargeAmount": 117572,
  "items": [{ "id": 1, "productId": 12, "variantId": null, "variant": null, "name": "Sac de riz 25 kg", "quantity": 1, "unitPrice": 35, "total": 35 }],
  "deliveryAddress": { "street": "...", "district": "Limete", "commune": "Limete", "city": "Kinshasa", "location": { "latitude": -4.36, "longitude": 15.35 } },
  "distanceKm": 9.1,
  "subtotal": 35, "deliveryFee": 5.5, "serviceFee": 0.7, "discountAmount": 0, "passDiscount": 0, "total": 41.2,
  "vendor": { "id": 3, "name": "..." }, "client": { "...": "..." }, "driver": { "...": "..." },
  "pickup": { "businessName": "...", "street": "...", "district": "...", "city": "...", "instructions": null, "location": { "...": "..." } },
  "delivery": { "...": "objet livraison" },
  "statusHistory": [{ "status": "acceptee", "note": null, "at": "..." }],
  "deliveryGroup": null, "groupBuyCode": null, "groupHold": false,
  "bonus": null, "recipient": null, "isGift": false,
  "traffic": { "level": "yellow", "source": "google" }, "estimatedDelivery": "...",
  "createdAt": "...", "updatedAt": "..."
}
```

| Champ | Qui le voit |
|---|---|
| `deliveryCode` (code de livraison / de retrait) | le **client** seulement |
| `pickupCode` (code de remise au livreur) | le vendeur et l'admin |
| `commissionAmount`, `vendorNet` | le vendeur et l'admin |
| `driverEarning`, `bonus`, `lockedReason`, `pickupDistanceKm` | les livreurs (liste des courses) et l'admin |
| `recipient` (cadeau : à qui remettre) | vendeur, livreur, admin ; caché à la personne qui offre |
| adresse exacte d'un cadeau livré chez l'organisateur | cachée à la personne qui offre (seule la commune est visible) |
| `fulfillmentOptions` (`modes`, `vendorFee`) | dans le devis, pour proposer les modes de remise |

### Panier à payer (`checkout`)

```json
{
  "id": "uuid", "status": "pending_payment",
  "paymentMethod": "mobile_money", "paymentCurrency": "CDF", "exchangeRate": 2800,
  "subtotal": 123000, "deliveryFee": 15000, "clientFee": 2460, "discount": 0, "passDiscount": 0, "total": 140460,
  "expiresAt": "...", "paidAt": null,
  "payment": { "id": "uuid", "status": "pending", "operator": "mpesa", "failureReason": null },
  "orders": ["...objets commande..."]
}
```

Un panier peut créer **plusieurs commandes** (une par boutique et par devise), payées en une fois.
Le devis (`POST /checkouts/quote`) renvoie le même objet sans `id` ni `payment`, avec `groupedDelivery`.

---

## 4. Parcours principaux

### Inscription et connexion

1. `POST /register` → `{ user, token }`. Un code part par WhatsApp (SMS de secours).
2. `POST /me/phone/verify` avec le code. Renvoyer : `POST /me/phone/verification` (1 par minute).
3. Autres connexions : code à usage unique (`/auth/otp/*`), Google/Apple (`/auth/social`), commande sans compte (`/auth/express/*`).
4. Vendeur : `PUT /vendor/profile`. Livreur : `PUT /driver/profile`. Puis validation par l'admin (`isValidated`).

### Commande et paiement

1. Le panier vit dans le navigateur. Avant la caisse : `GET /checkouts/options?vendors=3,8` (modes de remise proposés).
2. Devis exact : `POST /checkouts/quote` (même corps que la commande, rien n'est enregistré).
3. `POST /checkouts`. Mobile money : le client valide sur son téléphone ; interroger `GET /checkouts/{id}` toutes les 3 s.
   `paid` = succès ; `payment.status = failed` → `POST /checkouts/{id}/payments` ; `expired` = annulé, stock remis.
4. Espèces : panier `cash_due` tout de suite (livreur AStore ; retrait en boutique si l'admin l'autorise).

### Vie d'une commande

| Étape | Livreur AStore (`driver`) | Retrait (`pickup`) | La boutique livre (`vendor`) |
|---|---|---|---|
| Accepter / préparer / prête | vendeur : `accept`, `prepare`, `ready` | idem | idem |
| Prise en charge | livreur : `POST /driver/orders/{id}/claim` | — | vendeur : `POST /vendor/orders/{id}/ship` |
| Récupération | livreur : `pickup` avec le code de remise | — | — |
| Arrivée | livreur : `arrived` (+ `proof` si demandé) | — | — |
| Remise avec le code du client | livreur : `confirm` | vendeur : `POST /vendor/orders/{id}/handover` | vendeur : `handover` |
| Échec | livreur : `fail` → retour à la boutique | client absent : annulation auto (72 h) ou bouton vendeur | — |

À la remise, l'argent est réparti automatiquement (vendeur, livreur, AStore). Le client note ensuite (`POST /orders/{id}/ratings`).

---

## 5. Routes publiques

### Compte

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/register` | `name`, `email`, `phone`, `password`, `password_confirmation`, `role`?, `accept_whatsapp`, `accept_terms`, `referral_code`? | 201 `{ user, token }` |
| POST | `/login` | `email`, `password` | `{ user, token }`, ou `{ twoFactorRequired: true, challenge }` si la double authentification est active |
| POST | `/auth/2fa` | `challenge`, `code` | `{ user, token }` |
| POST | `/auth/otp/request` · `/auth/otp/login` | `phone` · `phone`, `code` | connexion par code |
| POST | `/auth/social` | `provider` (`google`/`apple`), `id_token`, `name`?, `role`?, `phone`?, `accept_*`? | `{ user, token }`, 422 `signup_required`, 409 `account_exists` |
| POST | `/auth/forgot-password` · `/auth/reset-password` | `phone` · `phone`, `code`, `password`, `password_confirmation` | |
| POST | `/auth/express/request` · `/confirm` | `phone`, `channel`? · `phone`, `code`, `name`, `accept_whatsapp`?, `referral_code`? | commander sans compte (`guest_checkout`) |

### Catalogue et pages publiques

| Méthode | Route | Paramètres / réponse |
|---|---|---|
| GET | `/categories` · `/categories/{id}` · `/categories/{id}/attributes` | catégories actives, caractéristiques à remplir |
| GET | `/products` | voir ci-dessous ; paginé (12) |
| GET | `/products/{id}` · `/products/{id}/reviews` · `/products/{id}/share.jpg` | fiche, avis, image de partage |
| GET | `/vendors` · `/vendors/{id}` | boutiques (`verification`, `featured`, `isProducer`), page boutique (`isFavorite` pour la personne connectée, `followersCount`) |
| GET | `/home` | `lat`, `lng`? → `forYou`, `nearYou`, `popular`, `recentlyViewed` |
| GET | `/features` | interrupteurs des fonctionnalités |
| GET | `/communes` | `city`? → `{ data: [communes de la ville] }` (Kinshasa par défaut) |
| GET | `/cities` | `{ multiCity, default, data: [{ name, province, communes, center: { latitude, longitude } }] }` : villes ouvertes (Kinshasa seule tant que `multi_city` est éteint) |
| GET | `/public/info` | coordonnées, règles réelles (frais, délais), chiffres publiés |
| GET | `/subscription-plans` | `{ enabled, data: [formules] }` (page « Vendre sur AStore ») |
| GET | `/promotions/featured` | fenêtre « Bons plans » : `{ products, codes, everyHours, delaySeconds }` (`promo_popup`) |
| GET | `/wishlists/{code}` | liste d'envies partagée (`wishlists`) |
| GET | `/group-buys/{code}` | achat groupé partagé (`group_buy`) |
| GET | `/legal/{type}` | `{ type, version, content, html, publishedAt }` (`html` nettoyé, prêt à afficher) |
| GET | `/exchange-rate` | `{ usdToCdf, updatedAt, isStale }` |
| POST | `/contact` | `name`, `email`/`phone`, `subject`, `message` (`contact_form`) |
| POST | `/client-errors` | erreurs du site (surveillance) |

Paramètres de `GET /products` : `search`, `category`, `vendor`, `currency` + `min_price`/`max_price`, `in_stock`, `on_sale`, `producer` (boutiques de producteurs),
`min_rating`, `lat`/`lng`/`radius_km`, `sort` (`newest`, `price_asc`, `price_desc`, `rating`, `popular`, `nearest`), `city`, `page`.

---

## 6. Toute personne connectée

| Méthode | Route | Corps / réponse |
|---|---|---|
| GET | `/me` · POST `/logout` | profil ; déconnexion |
| PATCH | `/me/profile` · POST `/me/avatar` | nom, langue… ; photo |
| PATCH | `/me/password` | `current_password`, `password`, `password_confirmation` |
| POST | `/me/phone/verification` · `/me/phone/verify` · PATCH `/me/phone` | vérification du numéro |
| POST | `/me/email/verification` · `/me/email/verify` · PATCH `/me/email` | vérification de l'e-mail |
| POST | `/me/2fa/setup` · `/me/2fa/confirm` · DELETE `/me/2fa` | double authentification (obligatoire pour l'admin) |
| POST | `/me/social` | lier Google ou Apple |
| PATCH | `/me/notifications` | `whatsapp`?, `push`? |
| POST / DELETE | `/me/devices` | `token`, `platform` : appareil pour les notifications push |
| POST | `/me/legal/accept` | accepte les dernières CGU / confidentialité |
| GET / PUT | `/me/preferences/categories` · PUT `/me/preferences/currency` | centres d'intérêt, devise d'affichage |
| DELETE | `/me/history` · POST `/events` | historique ; événement (`cart_add`) |
| GET | `/me/export` · DELETE `/me` | export des données ; suppression (`confirmation: SUPPRIMER`) |
| GET | `/notifications` · `/notifications/unread-count` | liste paginée ; `{ count }` |
| POST | `/notifications/read-all` · `/notifications/{id}/read` | |
| GET / POST | `/orders/{id}/ratings` | notes vendeur / livreur / produits (7 jours après la livraison) |
| POST | `/orders/{id}/products/{productId}/review-photos` | photos d'un avis (3 max, `review_photos`) |
| GET | `/orders/{id}/receipt` · `/orders/{id}/proof-photo` | reçu PDF ; photo de remise |
| GET | `/claims/{id}/photos/{index}` | photo d'une réclamation |
| GET | `/me/referral` · `/me/vouchers` | parrainage ; bons personnels (parrainage, fidélité) |
| POST | `/alerts` · `/alerts/{id}/position` · GET `/me/alerts` | « Alerter l'équipe » / SOS livreur (`team_alerts`) |
| GET | `/chat/conversations` · `/chat/unread` · `/chat/teammates` | discussions |
| POST | `/chat/shop` · `/chat/direct` | ouvrir une discussion avec une boutique / un collègue |
| GET / POST | `/chat/conversations/{id}/messages` | lire ; envoyer (texte, image) |
| POST | `/chat/conversations/{id}/read` · `/report` | lu ; signaler |
| GET | `/chat/messages/{id}/image` | image d'un message |

---

## 7. Client

| Méthode | Route | Corps / paramètres |
|---|---|---|
| GET / POST / PUT / DELETE | `/addresses`, `/addresses/{id}` | `label`, `street`, `district`?, `commune`?, `city`, `latitude`, `longitude`, `is_default`? |
| GET | `/checkouts/options` | `vendors=3,8` → `{ data: [{ vendorId, name, modes, vendorFee, cashPickup, pickup }] }` |
| POST | `/checkouts/quote` · `/checkouts` | voir ci-dessous |
| GET | `/checkouts/{id}` · POST `/checkouts/{id}/payments` | suivi du paiement ; relance (`operator`, `phone`) |
| GET | `/orders` · `/orders/{id}` · POST `/orders/{id}/cancel` | commandes ; annulation (avant acceptation) |
| GET | `/me/stats` | résumé de ses achats |
| GET / PUT / DELETE | `/me/favorites`, `/me/favorites/ids`, `/me/favorites/{productId}` | favoris (produits) |
| GET / PUT / DELETE | `/me/favorite-vendors`, `/me/favorite-vendors/ids`, `/me/favorite-vendors/{vendorId}` | boutiques favorites : `{ data: [cartes boutique], meta }`, `{ ids: [...] }` ; 200 maximum |
| GET / PUT / DELETE | `/me/stock-alerts/ids`, `/products/{id}/stock-alert` | alerte de retour en stock |
| GET / POST | `/orders/{id}/claim` · `/orders/{id}/claims` | réclamation (`reason`, `description`, photos ; `claims`) |
| POST | `/products/{id}/offers` · GET `/products/{id}/my-offer` · GET `/me/offers` · POST `/offers/{id}/respond` | négociation du prix (`price_offers`) |
| GET | `/me/group-buys` | mes achats groupés |
| GET / POST | `/me/loyalty` · `/me/loyalty/redeem` | points de fidélité ; échange (`points`) contre un bon (`loyalty`) |
| GET / POST | `/me/delivery-pass` · GET `/me/delivery-pass/{id}` | abonnement livraison : `period`, `currency`, `operator`, `phone` (`delivery_pass`) |
| GET / POST / PUT / DELETE | `/me/wishlists`, `/me/wishlists/{id}` | listes d'envies : `title`, `occasion`, `event_date`?, `message`?, `delivery_mode` (`owner`/`buyer`), `address_id`, `is_open` |
| POST / PATCH / DELETE | `/me/wishlists/{id}/items`, `/me/wishlists/{id}/items/{itemId}` | articles : `product_id`, `variant_id`?, `quantity`, `note`? |

Corps de `POST /checkouts` (et du devis, sans `operator`/`phone`) :

| Champ | Rôle |
|---|---|
| `items` | `[{ product_id, variant_id?, quantity, offer_id?, group_buy?, wishlist_item_id? }]` |
| `address_id` | adresse avec position GPS ; inutile si tout est retiré en boutique ou pour un cadeau livré chez l'organisateur |
| `fulfillment` | `{ "<vendorId>": "driver" \| "pickup" \| "vendor" }` (par défaut : livreur AStore) |
| `payment_method`, `payment_currency` | `mobile_money` / `cash` ; `USD` / `CDF` |
| `operator`, `phone` | mobile money |
| `promo_code`?, `grouped_delivery`?, `notes`? | code promo, livraison groupée, message |

Règles : un **acompte** (véhicule…) se commande seul, sans code promo, et se paie en ligne ; la livraison par la boutique
se paie en ligne ; les espèces au retrait dépendent de l'admin et d'un plafond de dette par boutique.

---

## 8. Vendeur (`/vendor/...`)

Un employé de la boutique utilise les mêmes routes, limitées à son rôle (Gérant, Préparateur, Catalogue).

| Méthode | Route | Corps / paramètres |
|---|---|---|
| GET / PUT | `/vendor/profile` | `business_name`, `business_description`?, `street`, `district`?, `commune`?, `city`, `latitude`, `longitude`, vitrine (`slogan`, `opening_hours`, `whatsapp`, `socials`, `is_temporarily_closed`, `closed_message`), `delivery_communes`, `offers_pickup`, `pickup_instructions`, `offers_own_delivery`, `own_delivery_fee: { USD, CDF }` |
| POST / DELETE | `/vendor/profile/logo` · `/profile/banners` · `/profile/banners/{index}` | logo, images de vitrine (5 max) |
| GET | `/ai/assistant` | — → `{ remaining, dailyLimit }` : questions restantes aujourd'hui. **Sans connexion obligatoire** : un visiteur est compté par adresse IP ; avec un jeton, par compte. Interrupteur `ai_assistant` |
| POST | `/ai/assistant/chat` | `question` (2 à 500 car.), `history`? (20 échanges max ; seuls les 6 derniers sont utilisés ; non conservés) → `{ answer, remaining }`. Données selon la personne : visiteur = informations publiques d'AStore ; client = + ses commandes ; vendeur = + sa boutique (30 jours) ; livreur = + ses courses et gains ; admin = + agrégats de la plateforme. Téléphones et e-mails retirés. 429 si la limite journalière est atteinte, 503 si le fournisseur est indisponible |
| GET | `/vendor/counts` | pastilles du menu → `{ counts: { orders, products, reviews?, offers?, claims } }` : commandes à accepter ou préparer, stock faible, avis du mois sans réponse, offres en attente, réclamations sans réponse. Un employé ne reçoit que celles de son rôle |
| POST | `/vendor/ai/shop-draft` | `business_name`, `sells`?, `district`?, `current`? → `{ description, slogan, tips }` |
| GET / POST | `/vendor/products` | liste ; création : `category_id`, `name`, `description`, `price`, `currency`, `stock`, `is_active`, `sale_price`?, `sale_starts_at`?, `sale_ends_at`?, `specs`?, `search_keywords`?, `variants`?, `negotiable`?, `auto_accept_price`?, `low_stock_alert`?, `group_price`/`group_size`/`group_hours`?, `size_class`?, `deposit_percent`? |
| GET / PUT / DELETE | `/vendor/products/{id}` | |
| POST / DELETE | `/vendor/products/{id}/images` · `/images/{imageId}` | photos (`images[]`) |
| POST | `/vendor/ai/product-draft` | `multipart` : `name`?, `notes`?, `category_id`?, `image`? → fiche proposée |
| GET / POST | `/vendor/products/import/template` · `/products/export` · `/products/import` | Excel (`product_import`) |
| GET | `/vendor/orders` · `/vendor/orders/{id}` · `/orders/{id}/picking-slip` | commandes payées ou en espèces ; bon de préparation PDF |
| POST | `/vendor/orders/{id}/accept` · `/prepare` · `/ready` · `/cancel` (`reason`) | étapes |
| POST | `/vendor/orders/{id}/ship` · `/handover` (`code`) | la boutique part livrer ; remise au client avec son code |
| POST | `/vendor/orders/{id}/return-received` | colis d'une livraison ratée revenu à la boutique |
| GET | `/vendor/stats` · `/stats/sales` | statistiques ; courbes de ventes (`from`, `to`, `period`) |
| GET | `/vendor/reports/sales` | export Excel des ventes |
| GET / POST | `/vendor/reviews` · `/reviews/{id}/reply` | avis reçus ; réponse publique |
| GET / POST | `/vendor/offers` · `/offers/{id}/respond` | négociations (`accept`, `refuse`, `counter` + `price`) |
| GET | `/vendor/group-buys` | achats groupés de la boutique |
| GET / POST | `/vendor/claims` · `/claims/{id}/respond` | réclamations ; version de la boutique |
| GET / POST / PATCH / DELETE | `/vendor/promo-codes`, `/promo-codes/{id}` | codes de la boutique (`advertised` : affiché dans « Bons plans ») |
| GET / POST | `/vendor/wallet` · `/vendor/payouts` | portefeuille ; retrait (`currency`, `amount`, `operator`, `phone`) |
| GET | `/vendor/subscription` | formule, essai, historique (`subscriptions`) |
| POST | `/vendor/subscription/plans/{id}/trial` · `/subscribe` | essai gratuit ; paiement (`period`, `currency`, `method` = `wallet`/`mobile_money`) |
| GET / PATCH | `/vendor/subscription/periods/{id}` · `/subscription/auto-renew` | suivi du paiement ; renouvellement |
| GET / POST | `/vendor/verification` · `/verification/location` | dossier KYB (`multipart` : `legal_name`, `rccm_number`, `tax_id`, `id_type`, `id_number`, `id_expires_at`?, `id_front`, `id_back`?, `address_proof`, `rccm_doc`?) ; position confirmée sur place (`latitude`, `longitude`, `accuracy`) |
| GET / POST / PATCH / DELETE | `/vendor/staff`, `/staff/activity`, `/staff/{id}` | employés (`vendor_staff`) |

Portefeuille et retraits : boutique validée, numéro vérifié, conditions acceptées.

---

## 9. Livreur (`/driver/...`)

Tout, sauf profil, zones, niveau, argent et portefeuille, exige un livreur validé, un numéro vérifié et les conditions acceptées.

| Méthode | Route | Corps / réponse |
|---|---|---|
| GET / PUT | `/driver/profile` | `vehicle_type`, `license_plate`?, `id_document_type`, `id_document_number`, `guarantor_name`, `guarantor_phone` |
| GET / PUT | `/driver/work` | communes et horaires de travail (`work_zones`) ; `city`, `cities` (villes ouvertes), `communes` de sa ville. PUT : `zones`, `schedule`, `city`? |
| GET | `/driver/level` | niveau, note pondérée, prochain niveau (`driver_levels`) |
| GET | `/driver/money` · `/driver/stats` | caution, espèces à reverser ; statistiques |
| PATCH | `/driver/availability` | `is_available`, `latitude` + `longitude` |
| POST | `/driver/location` | `latitude`, `longitude` (30/min) |
| GET | `/driver/orders/available` | tableau des courses proches : `pickupDistanceKm`, `driverEarning`, `bonus`, `lockedReason`, `sizeClass`, `deliveryGroup` |
| GET | `/driver/orders/{id}/route` | `toPickup`, `toClient` : `{ distanceKm, minutes, level, source }` |
| POST | `/driver/orders/{id}/claim` | 201 livraison ; 409 si déjà prise, véhicule inadapté, trop d'espèces, grosse commande, autre ville |
| GET | `/driver/deliveries` · `/driver/deliveries/{id}` | ses livraisons |
| POST | `/driver/deliveries/{id}/pickup` (`code`) · `/arrived` · `/proof` (`photo`) · `/confirm` (`code`, `latitude`?, `longitude`?) | étapes de la course |
| POST | `/driver/deliveries/{id}/release` · `/fail` (`reason`) | se désister avant la récupération ; livraison impossible |
| GET / POST | `/driver/wallet` · `/driver/payouts` | portefeuille ; retrait |

---

## 10. Administration (`/admin/...`)

Admin avec double authentification. Si les rôles de l'équipe sont activés, chaque bloc exige une permission (le Super Admin a tout).

| Permission | Routes |
|---|---|
| — (selon les permissions) | GET `/admin/counts` → pastilles du menu `{ counts: { validations, verifications, users, orders, alerts, claims, messages, finances, catalog } }` ; chaque compteur n'est présent que si la permission de la page est accordée |
| `settings.manage` | GET/PUT `/admin/settings` (blocs `fees`, `fx`, `payment`, `cash`, `delivery`, `payout`, `driver`, `reviews`, `history`, `routing`, `otp`, `features`, `claims`, `notifications`, `company`, `ai`, `referral`, `offers`, `group_buy`, `loyalty`, `delivery_pass`, `driver_levels`, `surge`, `promo_popup`, `deposit`) ; `/admin/system/health` ; POST `/admin/legal` (`type`, `content` en HTML) ; `/admin/ai/status` ; GET/PUT `/admin/subscription-plans` |
| `settings.manage` ou `orders.manage` | GET `/admin/surge` ; POST `/admin/surge/rain` (`hours`, 0 = arrêter) |
| `users.view` / `users.manage` | `/admin/users`, `/admin/users/{id}`, `/users/{id}/id-document`, PATCH `/users/{id}` (`is_active`, `is_validated`) ; `/admin/verifications`, `/verifications/{id}` + `approve`, `reject` (`reason`), `location` ; `/admin/kyb/files/{user}/{key}` (lien signé 10 min) |
| `stats.view` | GET `/admin/stats` (`days` = 7, 14, 30, 90 ; `from`, `to`) |
| `orders.view` / `orders.manage` | `/admin/orders`, `/admin/orders/{id}` ; `cancel`, `unassign-driver`, `return-received`, `declare-lost` ; `/admin/alerts` + `acknowledge`, `resolve` |
| `fx.manage` | `/admin/exchange-rates` (POST `rate`, `confirm`), `/exchange-rates/refresh` |
| `finance.view` / `finance.manage` | `/admin/finance`, `/payouts` (+ `retry`), `/payments/review`, `/payments/{id}/refund`, `/drivers/{id}/money`, `/drivers/{id}/cash-remittances`, `/deposit`, `/deposit/deduct`, `/deposit/return`, `/adjustments`, `/orders/{id}/refund-after-delivery` ; `/admin/subscriptions`, POST `/subscriptions/grant` |
| `reviews.manage` | `/admin/ratings`, PATCH `/ratings/{id}`, `/product-reviews/{id}` (`hidden`) |
| `catalog.manage` | `/admin/categories` (+ attributs), `/admin/products` (+ `block`, `unblock`, `ai-clear`, DELETE) |
| `messages.manage` | `/admin/chat/reported`, `/chat/conversations/{id}/resolve`, `/admin/contact-messages` |
| `claims.manage` | `/admin/claims`, `/claims/{id}/resolve` |
| `promo.manage` | `/admin/promo-codes` (codes AStore, remise payée par AStore) |
| `audit.view` · `team.manage` | `/admin/audit` · `/admin/team` (équipe admin et permissions) |

---

## 11. Services externes

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/webhooks/pawapay/{deposits\|payouts\|refunds}` | Rappels de pawaPay. Le statut est **toujours revérifié** chez pawaPay ; adresses IP filtrées (`PAWAPAY_CALLBACK_IPS`) |
| POST | `/webhooks/payments` | Ancien fournisseur générique (signature `X-Signature`, HMAC SHA-256 avec `PAYMENT_WEBHOOK_SECRET`) |
| GET / POST | `/webhooks/whatsapp` | Vérification Meta, puis statuts des messages (`X-Hub-Signature-256`) |
| POST | `/dev/payments/{id}/simulate` | **Local uniquement** : simule l'opérateur (`outcome` = `succeeded`/`failed`) |

Références de paiement pawaPay : `CHK-` (panier), `SUB-` (abonnement boutique), `PASS-` (abonnement livraison).

---

### Frais de paiement pris en charge par AStore

Le client paie le prix affiché, le vendeur touche sa part entière et le livreur garde 95 % de la livraison :
les frais du fournisseur de paiement sortent de la marge d'AStore. Ils sont enregistrés pour que le revenu
de la plateforme soit net.

| Où | Quoi |
|---|---|
| `payments.fee_amount`, `fee_source`, `net_amount` | frais d'un encaissement, son origine, et ce qui reste |
| `payouts.fee_amount`, `fee_source` | frais d'un versement vers un vendeur ou un livreur |
| Registre, compte `platform` | `payment_fee` et `payout_fee`, en négatif |
| `GET /admin/finance` → `revenue` | `gross`, `gatewayFees`, `commercialCosts`, `losses`, `other`, `net`, `gatewayFeeRatio`, `byKind`, `feesAreEstimated` (paramètres `from` et `to`) |

`fee_source` vaut `provider` quand le fournisseur a renvoyé le frais réel, `estimated` quand il vient des taux
de `config/payment.php`. Tant que les grilles des opérateurs ne sont pas confirmées, les frais sont estimés et
plutôt sous-estimés : `feesAreEstimated` le signale dans le rapport.

La somme de `gross`, `gatewayFees`, `commercialCosts`, `losses` et `other` égale toujours `net`, qui égale le
solde du compte `platform` : un type d'écriture inconnu tombe dans `other` plutôt que d'être ignoré.


## 12. Temps réel (Laravel Reverb)

Canaux privés (autorisation : `POST /api/broadcasting/auth` avec le token, appelé par le site via `/bff/broadcasting/auth`) :

| Canal | Événements |
|---|---|
| `users.{id}` | nouvelle notification, message de discussion |
| `orders.{id}` | `OrderUpdated` (statut), `DriverMoved` (position du livreur, heure d'arrivée) |
| `drivers` (livreurs validés) | `OrderReadyForDrivers` (nouvelle course prête), `OrderTaken` (course prise par un autre) |

Sans temps réel (Reverb arrêté ou injoignable), le site rafraîchit régulièrement : paiement 3 s, suivi 10 s,
commande vendeur 15 s, cloche 30 s, courses disponibles 15 s.

---

## 13. Tâches automatiques

En local : `php artisan schedule:work`. Sur le serveur : `php artisan schedule:run` chaque minute (cron).

| Commande | Fréquence | Rôle |
|---|---|---|
| `payments:expire` | chaque minute | annule les paniers non payés à temps |
| `payouts:process` | chaque minute | envoie retraits et remboursements |
| `whatsapp:send` | chaque minute | envoie ou relance les messages WhatsApp |
| `payments:reconcile` | 5 min | va chercher les résultats de paiement perdus |
| `group-buys:expire` | 5 min | achats groupés incomplets : remboursement |
| `deliveries:release-groups` | 5 min | livraison groupée bloquée par une boutique lente |
| `offers:expire` | 15 min | prix négociés non commandés à temps |
| `subscriptions:renew` | chaque heure | abonnements des boutiques : rappels, renouvellement, retour au Gratuit |
| `delivery-passes:expire` | chaque heure | abonnements livraison des clients |
| `pickups:expire` | chaque heure | retraits non récupérés (72 h ; 14 jours pour un acompte) : annulation, remboursement |
| `fx:refresh` | toutes les 6 h | taux de change automatique (si activé) + alerte si périmé |
| `reports:vendor-sales` | chaque jour 7 h | résumé des ventes aux boutiques (le lundi) |
| `kyb:expiry` | chaque jour 7 h 40 | pièces d'identité des boutiques vérifiées bientôt / déjà expirées |
| `backup:run` | chaque nuit 2 h 30 (+ fichiers le dimanche) | sauvegardes |
| `astore:prune` | chaque jour 3 h 10 | efface l'historique et les photos anciens |
