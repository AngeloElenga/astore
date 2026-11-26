# AStore — Mise en ligne (production)

Ce guide suppose un serveur **Ubuntu 24.04** (VPS 2 vCPU / 4 Go minimum), avec deux adresses :
`astore.cd` (le site Next.js) et `api.astore.cd` (Laravel + Reverb). Remplacez par vos domaines.

> Avant d'ouvrir au public : `php artisan astore:preflight` ne doit afficher **aucune ligne rouge**.
> Le même contrôle est visible dans **Admin → Santé du système**.

---

## 1. Comptes à ouvrir (dans cet ordre)

**Indispensables pour ouvrir**

| # | Service | Pourquoi | Ce qu'on met dans `.env` | Documents |
|---|---|---|---|---|
| 1 | **Entreprise** (RCCM, ID nat., compte bancaire) | exigé par pawaPay et pour encaisser | — | statuts, RCCM, ID nat., pièce du gérant |
| 2 | **Nom de domaine** (ex. `astore.cd`) + **serveur VPS** (Ubuntu, 2 vCPU / 4 Go) | héberger le site et l'API en HTTPS | `APP_URL`, `NEXT_PUBLIC_SITE_URL` | carte bancaire |
| 3 | **pawaPay** (pawapay.io) | paiements et retraits M-Pesa, Airtel, Orange (USD et CDF) | `PAYMENT_GATEWAY=pawapay`, `PAWAPAY_TOKEN`, `PAWAPAY_SANDBOX` | documents de l'entreprise |
| 4 | **Meta Business + WhatsApp Cloud API** | codes de connexion et messages | `WHATSAPP_DRIVER=cloud`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | numéro dédié ; vérification de l'entreprise pour monter en volume |
| 5 | **Firebase** (compte Google, gratuit) | notifications push | `PUSH_DRIVER=fcm`, `FIREBASE_CREDENTIALS` (fichier JSON du compte de service) ; site : `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | aucun |
| 6 | **Google Cloud** (même compte Google) | cartes (Maps JavaScript), trafic (Routes API), connexion Google | site : `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GOOGLE_MAP_ID`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` ; API : `GOOGLE_ROUTES_KEY`, `GOOGLE_CLIENT_IDS` | carte bancaire (crédit gratuit chaque mois) ; limiter chaque clé à votre domaine |
| 7 | **E-mail** (Brevo, Mailgun…) | reçus, vérification d'e-mail, rapports | `MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | domaine vérifié (DNS) |
| 8 | **Stockage externe** (Backblaze, Wasabi, S3) | copie des sauvegardes hors du serveur | `BACKUP_DISK=s3`, `AWS_*` | carte bancaire |

**Fortement conseillés**

| Service | Pourquoi | `.env` |
|---|---|---|
| **Twilio** | SMS de secours quand WhatsApp échoue | `SMS_DRIVER=twilio`, `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` |
| **Sentry** (gratuit au départ) | être prévenu des erreurs | `SENTRY_LARAVEL_DSN` |
| **Google AI Studio (Gemini)** et/ou **Groq** (gratuits au départ) | IA : fiches produit, boutique, recherche, modération | `AI_PROVIDER`, `AI_FALLBACK`, `GEMINI_API_KEY`, `GROQ_API_KEY` |

**Plus tard (facultatifs)**

| Service | Pourquoi | `.env` |
|---|---|---|
| **Google Play Console** (25 $ une fois) | publier l'application Android | site : `ANDROID_PACKAGE_NAME`, `ANDROID_CERT_SHA256` |
| **Apple Developer** (99 $ par an) | connexion Apple, application iPhone | `APPLE_CLIENT_IDS` ; site : `NEXT_PUBLIC_APPLE_CLIENT_ID`, `NEXT_PUBLIC_APPLE_REDIRECT_URI` |

Sans pawaPay, le site fonctionne en mode simulé (`PAYMENT_GATEWAY=fake`) : utile pour les tests, jamais en public.

Les clés se collent **uniquement** dans les fichiers `.env` du serveur, jamais dans le code ni sur GitHub.

### pawaPay, pas à pas
1. Créez le compte, faites valider l'entreprise (documents RCCM, ID nat., etc.).
2. **Bac à sable** : dans le tableau de bord, générez un jeton → `PAWAPAY_TOKEN=...`, `PAWAPAY_SANDBOX=true`.
3. Déclarez les **URL de rappel** (Callbacks) :
   - Dépôts : `https://api.astore.cd/api/webhooks/pawapay/deposits`
   - Envois (payouts) : `https://api.astore.cd/api/webhooks/pawapay/payouts`
   - Remboursements : `https://api.astore.cd/api/webhooks/pawapay/refunds`
4. Testez un achat et un retrait avec les numéros de test de pawaPay.
5. Passage en réel : nouveau jeton de **production**, `PAWAPAY_SANDBOX=false`, puis `php artisan config:cache`.
6. Gardez un œil sur le solde du portefeuille pawaPay : les retraits vendeurs/livreurs et les remboursements partent de là.

Sécurité : un rappel n'est jamais cru sur parole. AStore relit le statut chez pawaPay avec sa clé,
et n'accepte les rappels que depuis les adresses officielles de pawaPay. Si un rappel se perd,
`payments:reconcile` (toutes les 5 min) va chercher le statut lui-même.

---

## 2. Installer le serveur

```bash
sudo apt update && sudo apt install -y nginx mysql-server redis-server supervisor unzip git \
  php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip php8.3-gd php8.3-intl php8.3-bcmath php8.3-redis
curl -sS https://getcomposer.org/installer | php && sudo mv composer.phar /usr/local/bin/composer
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash - && sudo apt install -y nodejs && sudo npm i -g pm2
sudo apt install -y certbot python3-certbot-nginx
```

Base de données :
```sql
CREATE DATABASE astore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'astore'@'localhost' IDENTIFIED BY 'UN_MOT_DE_PASSE_LONG';
GRANT ALL ON astore.* TO 'astore'@'localhost';
```

## 3. Laravel (API)

```bash
cd /var/www && git clone <votre dépôt> astore-api && cd astore-api
composer install --no-dev --optimize-autoloader
composer require sentry/sentry-laravel      # suivi des erreurs (une seule fois)
cp .env.example .env && php artisan key:generate
```

Dans `.env` (en plus des clés du §1) :
```
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.astore.cd
DB_CONNECTION=mysql   (+ DB_HOST, DB_DATABASE, DB_USERNAME, DB_PASSWORD)
CACHE_STORE=redis
QUEUE_CONNECTION=redis
SESSION_DRIVER=redis
LOG_STACK=daily
BROADCAST_CONNECTION=reverb
REVERB_HOST=api.astore.cd
REVERB_PORT=443
REVERB_SCHEME=https
ADMIN_2FA_REQUIRED=true
TRUSTED_PROXIES=127.0.0.1,::1
MYSQLDUMP_PATH=mysqldump
BACKUP_DISK=s3
```

Puis :
```bash
php artisan migrate --force
php artisan storage:link
php artisan optimize          # met la configuration et les routes en cache
sudo chown -R www-data:www-data storage bootstrap/cache
```

## 4. Next.js (site)

```bash
cd /var/www && git clone <dépôt du site> online-sales-platform && cd online-sales-platform
npm ci
```
`.env.local` (production) :
```
API_URL=http://127.0.0.1:8000/api        # Next parle à Laravel en local, sans passer par Internet
NEXT_PUBLIC_SITE_URL=https://astore.cd
NEXT_PUBLIC_REVERB_APP_KEY=<REVERB_APP_KEY>
NEXT_PUBLIC_REVERB_HOST=api.astore.cd
NEXT_PUBLIC_REVERB_PORT=443
NEXT_PUBLIC_REVERB_SCHEME=https
NEXT_PUBLIC_FIREBASE_...=...
```
```bash
npm run build
pm2 start npm --name astore-web -- start -- -H 127.0.0.1 -p 3000   # joignable seulement via Nginx
pm2 save && pm2 startup
```

## 5. Nginx + HTTPS

`/etc/nginx/sites-available/astore` :
```nginx
# Site
server {
    server_name astore.cd www.astore.cd;
    client_max_body_size 20M;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
    }
}

# API Laravel + temps réel (wss)
server {
    server_name api.astore.cd;
    root /var/www/astore-api/public;
    index index.php;
    client_max_body_size 20M;

    location / { try_files $uri $uri/ /index.php?$query_string; }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }

    # Reverb : wss://api.astore.cd/app/...
    location ~ ^/(app|apps) {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 120s;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/astore /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d astore.cd -d www.astore.cd -d api.astore.cd
```

Accès interne pour Next.js (même serveur, sans repasser par Internet) — ajoutez ce bloc :
```nginx
server {
    listen 127.0.0.1:8000;
    root /var/www/astore-api/public;
    index index.php;
    client_max_body_size 20M;
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }
}
```
C'est ce que vise `API_URL=http://127.0.0.1:8000/api`. Next transmet l'adresse du visiteur,
donc les limites anti-abus restent par personne.
Si vous passez par Cloudflare, ajoutez ses plages d'adresses dans `TRUSTED_PROXIES`.

## 6. Processus permanents (Supervisor)

`/etc/supervisor/conf.d/astore.conf` :
```ini
[program:astore-queue]
command=php /var/www/astore-api/artisan queue:work --sleep=3 --tries=3 --max-time=3600
user=www-data
autostart=true
autorestart=true
numprocs=2
process_name=%(program_name)s_%(process_num)02d
stdout_logfile=/var/www/astore-api/storage/logs/queue.log

[program:astore-reverb]
command=php /var/www/astore-api/artisan reverb:start --host=127.0.0.1 --port=8080
user=www-data
autostart=true
autorestart=true
stdout_logfile=/var/www/astore-api/storage/logs/reverb.log
```
```bash
sudo supervisorctl reread && sudo supervisorctl update
```

Planificateur (paiements expirés, retraits, rapprochement, taux de change, sauvegardes…) :
```bash
sudo crontab -u www-data -e
* * * * * cd /var/www/astore-api && php artisan schedule:run >> /dev/null 2>&1
```

## 7. Sauvegardes

- Automatique : base chaque nuit à 02:30, base + images chaque dimanche.
- Fichiers dans `storage/app/backups` (gardés `BACKUP_KEEP_DAYS` jours) et copie sur `BACKUP_DISK`.
- Test manuel : `php artisan backup:run --files`.
- **Restaurer** (à tester une fois avant le lancement !) :
  ```bash
  gunzip -c storage/app/backups/db_AAAA-MM-JJ_HHMMSS.sql.gz | mysql -u astore -p astore
  ```
- Les admins sont prévenus si une sauvegarde échoue.

## 8. Avant d'ouvrir au public (check-list)

- [ ] `php artisan astore:preflight` : aucune ligne rouge
- [ ] Un vrai achat de 1 USD avec chaque opérateur (M-Pesa, Airtel, Orange), puis un remboursement
- [ ] Un retrait vendeur et un retrait livreur reçus sur le téléphone
- [ ] Code de connexion reçu par WhatsApp, puis par SMS (WhatsApp coupé)
- [ ] Notification push reçue sur Android (PWA installée)
- [ ] Temps réel : la position du livreur bouge sur la carte du client sans recharger
- [ ] Compte super admin avec double vérification activée ; mots de passe forts pour l'équipe
- [ ] Sauvegarde restaurée une fois sur une base de test
- [ ] Pages légales (CGU, confidentialité) relues et publiées
- [ ] Sentry reçoit une erreur de test : `php artisan sentry:test`

## 9. Mettre à jour

```bash
cd /var/www/astore-api && php artisan down
git pull && composer install --no-dev --optimize-autoloader
php artisan migrate --force && php artisan optimize
php artisan queue:restart && sudo supervisorctl restart astore-reverb
php artisan up

cd /var/www/online-sales-platform && git pull && npm ci && npm run build && pm2 restart astore-web
```
