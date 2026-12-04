# AStore — Guide de mise en production

Ce guide met AStore en ligne sur le serveur VPS LWS, avec le domaine `astorego.com` géré par Cloudflare.
Il suppose un serveur **Ubuntu 24.04** neuf. Chaque étape se fait une seule fois, sauf la partie « Mettre à jour ».

> Avant de commencer : la société doit être enregistrée et les comptes partenaires ouverts
> (voir `LANCEMENT_CHECKLIST.md`). Le site peut être installé avant, mais en mode test
> (pawaPay en bac à sable, WhatsApp et SMS simulés).

---

## 0. Vue d'ensemble

```text
Navigateur / téléphone
        │  HTTPS (Cloudflare)
        ▼
┌──────────────────────────── Serveur LWS ────────────────────────────┐
│ Nginx                                                                │
│  ├─ astorego.com         → Next.js (127.0.0.1:3000)                 │
│  ├─ api.astorego.com     → Laravel (PHP-FPM) — webhooks, images     │
│  ├─ ws.astorego.com      → Reverb (127.0.0.1:8080) — temps réel     │
│  └─ 127.0.0.1:8081       → Laravel, accès interne pour Next.js      │
│                                                                      │
│ Programmes permanents (Supervisor) : Next.js, Reverb, file d'attente │
│ Tâches planifiées (cron) : php artisan schedule:run chaque minute    │
│ MySQL 8 · sauvegarde chaque nuit                                     │
└──────────────────────────────────────────────────────────────────────┘
```

- Le navigateur ne parle **jamais** directement à Laravel : il passe par Next.js (`/bff`), qui garde le jeton dans un cookie httpOnly.
- `api.astorego.com` sert uniquement aux images, aux webhooks (pawaPay, WhatsApp) et plus tard à l'application mobile.
- Next.js appelle Laravel en interne (`127.0.0.1:8081`) : plus rapide, et Laravel reçoit la vraie adresse IP du client.

**Taille de serveur conseillée pour le pilote** : 2 cœurs, 4 Go de RAM, 40 Go de disque.

---

## 1. Préparer le serveur

Connexion en SSH avec l'utilisateur fourni par LWS, puis :

```bash
# Mises à jour et fuseau horaire
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Africa/Kinshasa

# Utilisateur dédié (ne jamais faire tourner le site en root)
sudo adduser astore
sudo usermod -aG sudo astore
su - astore

# Pare-feu : SSH, HTTP, HTTPS uniquement
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'   # après l'installation de Nginx (étape 2)
sudo ufw enable
```

**Sécuriser SSH** : se connecter avec une clé plutôt qu'un mot de passe, puis dans `/etc/ssh/sshd_config` mettre `PermitRootLogin no` et `PasswordAuthentication no`, et `sudo systemctl restart ssh`. Tester une nouvelle connexion **avant** de fermer la session en cours.

---

## 2. Installer les logiciels

AStore demande **PHP 8.4** (les composants Symfony 8 l'exigent), Node.js 22, MySQL 8.

```bash
# PHP 8.4 et extensions
sudo add-apt-repository ppa:ondrej/php -y
sudo apt update
sudo apt install -y php8.4-fpm php8.4-cli php8.4-mysql php8.4-mbstring php8.4-xml \
  php8.4-curl php8.4-zip php8.4-bcmath php8.4-intl php8.4-gd

# Composer
curl -sS https://getcomposer.org/installer | php
sudo mv composer.phar /usr/local/bin/composer

# Nginx, MySQL, Supervisor, Git, unzip
sudo apt install -y nginx mysql-server supervisor git unzip

# Node.js 22 et pnpm
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pnpm
```

Réglages PHP (`/etc/php/8.4/fpm/php.ini`) : `upload_max_filesize = 10M`, `post_max_size = 12M`, `memory_limit = 256M`, `expose_php = Off`. Puis `sudo systemctl restart php8.4-fpm`.

---

## 3. Base de données

```bash
sudo mysql_secure_installation
sudo mysql
```

```sql
CREATE DATABASE astore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'astore'@'localhost' IDENTIFIED BY 'UN_MOT_DE_PASSE_LONG_ET_UNIQUE';
GRANT ALL PRIVILEGES ON astore.* TO 'astore'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Le mot de passe va dans un gestionnaire de mots de passe, jamais dans Git ni dans WhatsApp.

---

## 4. Installer l'API Laravel

```bash
sudo mkdir -p /var/www && sudo chown astore:astore /var/www
cd /var/www
git clone <adresse-du-depot-astore-api> astore-api
cd astore-api

composer install --no-dev --optimize-autoloader
cp .env.example .env
php artisan key:generate
```

### Le fichier `.env` de production

Les valeurs à changer par rapport au développement :

```dotenv
APP_NAME=AStore
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.astorego.com
APP_TIMEZONE=Africa/Kinshasa
LOG_LEVEL=warning

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_DATABASE=astore
DB_USERNAME=astore
DB_PASSWORD=...

# Images servies par l'API
FILESYSTEM_DISK=public
PUBLIC_STORAGE_URL=https://api.astorego.com/storage

# Next.js appelle Laravel depuis le serveur lui-même
TRUSTED_PROXIES=127.0.0.1,::1

# Temps réel : Laravel publie vers Reverb en interne
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=...            # php artisan reverb:install génère ces trois valeurs
REVERB_APP_KEY=...
REVERB_APP_SECRET=...
REVERB_HOST=127.0.0.1
REVERB_PORT=8080
REVERB_SCHEME=http

# Paiement : bac à sable tant que le compte pawaPay de production n'est pas validé
PAYMENT_GATEWAY=pawapay
PAWAPAY_TOKEN=...
PAWAPAY_SANDBOX=true          # passer à false le jour du lancement
PAWAPAY_CALLBACK_IPS=...      # adresses IP officielles de pawaPay

# WhatsApp, SMS, notifications, IA
WHATSAPP_DRIVER=cloud         # après validation Meta ; sinon laisser le mode simulé
SMS_DRIVER=twilio             # ou fournisseur local retenu
PUSH_DRIVER=fcm
AI_PROVIDER=gemini
AI_FALLBACK=groq

# E-mails (reçus, factures, rapports)
MAIL_MAILER=smtp
MAIL_FROM_ADDRESS=no-reply@astorego.com

# Sauvegardes : copie hors du serveur (voir étape 10)
BACKUP_KEEP_DAYS=14
BACKUP_DISK=s3

# Suivi des erreurs
SENTRY_LARAVEL_DSN=...

# Premier compte administrateur
ADMIN_EMAIL=...
ADMIN_PHONE=...
ADMIN_PASSWORD=...           # à changer à la première connexion, puis retirer d'ici
```

Toutes les clés (pawaPay, WhatsApp, Twilio, Firebase, Gemini, Groq, Google) viennent des comptes ouverts au nom de la société.

### Base, fichiers et caches

```bash
php artisan migrate --force
php artisan db:seed --force        # catégories, réglages, administrateur
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache

# Droits d'écriture pour PHP
sudo chown -R astore:www-data storage bootstrap/cache
sudo chmod -R 775 storage bootstrap/cache

# Vérification complète : tout doit être vert ou orange, aucun rouge
php artisan astore:preflight
```

`astore:preflight` est l'outil de contrôle intégré à AStore : il signale ce qui bloque encore la production.

---

## 5. Installer le site Next.js

```bash
cd /var/www
git clone <adresse-du-depot-astore-web> astore-web
cd astore-web
pnpm install --frozen-lockfile
cp .env.example .env.local
```

`.env.local` de production :

```dotenv
API_URL=http://127.0.0.1:8081/api
NEXT_PUBLIC_SITE_URL=https://astorego.com
NEXT_PUBLIC_SUPPORT_WHATSAPP=243XXXXXXXXX

NEXT_PUBLIC_REVERB_APP_KEY=...      # identique à REVERB_APP_KEY de Laravel
NEXT_PUBLIC_REVERB_HOST=ws.astorego.com
NEXT_PUBLIC_REVERB_PORT=443
NEXT_PUBLIC_REVERB_SCHEME=https

NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=... # clé limitée au domaine astorego.com
NEXT_PUBLIC_GOOGLE_MAP_ID=...
NEXT_PUBLIC_FIREBASE_...=...        # toutes les valeurs Firebase
NEXT_PUBLIC_GOOGLE_CLIENT_ID=...    # ou laisser vide et couper l'interrupteur login_google
```

```bash
pnpm build
```

La construction échoue s'il reste une erreur de type : c'est voulu.

---

## 6. Nginx

### `/etc/nginx/conf.d/cloudflare-real-ip.conf`

Cloudflare se place entre les visiteurs et le serveur. Sans ce fichier, Laravel verrait l'adresse de Cloudflare au lieu de celle du client : les limites anti-abus et le contrôle des rappels pawaPay ne fonctionneraient pas.

```nginx
# Liste officielle : https://www.cloudflare.com/ips/ (à revérifier de temps en temps)
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
set_real_ip_from 103.22.200.0/22;
set_real_ip_from 103.31.4.0/22;
set_real_ip_from 141.101.64.0/18;
set_real_ip_from 108.162.192.0/18;
set_real_ip_from 190.93.240.0/20;
set_real_ip_from 188.114.96.0/20;
set_real_ip_from 197.234.240.0/22;
set_real_ip_from 198.41.128.0/17;
set_real_ip_from 162.158.0.0/15;
set_real_ip_from 104.16.0.0/13;
set_real_ip_from 104.24.0.0/14;
set_real_ip_from 172.64.0.0/13;
set_real_ip_from 131.0.72.0/22;
real_ip_header CF-Connecting-IP;
```

### `/etc/nginx/sites-available/astore`

```nginx
# Site public — Next.js
server {
    listen 443 ssl http2;
    server_name astorego.com www.astorego.com;
    ssl_certificate     /etc/ssl/cloudflare/astorego.pem;
    ssl_certificate_key /etc/ssl/cloudflare/astorego.key;

    client_max_body_size 12m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-Host $host;
    }
}

# API publique — images, webhooks, application mobile
server {
    listen 443 ssl http2;
    server_name api.astorego.com;
    ssl_certificate     /etc/ssl/cloudflare/astorego.pem;
    ssl_certificate_key /etc/ssl/cloudflare/astorego.key;

    root /var/www/astore-api/public;
    index index.php;
    client_max_body_size 12m;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
        fastcgi_param HTTP_X_FORWARDED_FOR "";   # la vraie IP vient de real_ip ci-dessus
    }

    location ~ /\.(?!well-known) { deny all; }
}

# API interne — réservée à Next.js sur le même serveur
server {
    listen 127.0.0.1:8081;
    server_name _;
    root /var/www/astore-api/public;
    index index.php;
    client_max_body_size 12m;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
    }
}

# Temps réel — Reverb (WebSocket)
server {
    listen 443 ssl http2;
    server_name ws.astorego.com;
    ssl_certificate     /etc/ssl/cloudflare/astorego.pem;
    ssl_certificate_key /etc/ssl/cloudflare/astorego.key;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 120s;
    }
}

# Tout le trafic HTTP part vers HTTPS
server {
    listen 80;
    server_name astorego.com www.astorego.com api.astorego.com ws.astorego.com;
    return 301 https://$host$request_uri;
}
```

```bash
sudo ln -s /etc/nginx/sites-available/astore /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

---

## 7. Domaine et HTTPS avec Cloudflare

1. Dans Cloudflare, zone `astorego.com` → **DNS** : créer `A` pour `@`, `www`, `api`, `ws` vers l'adresse IP du serveur LWS, nuage **orange** (proxifié).
2. **SSL/TLS → Vue d'ensemble** : mode **Complet (strict)**.
3. **SSL/TLS → Serveur d'origine** : créer un **certificat d'origine** (15 ans) pour `astorego.com, *.astorego.com`. Copier le certificat dans `/etc/ssl/cloudflare/astorego.pem` et la clé dans `/etc/ssl/cloudflare/astorego.key` (`chmod 600` sur la clé).
4. **SSL/TLS → Certificats Edge** : activer « Toujours utiliser HTTPS ».
5. **Réseau** : vérifier que **WebSockets** est activé (nécessaire pour `ws.astorego.com`).
6. Pare-feu du serveur (option renforcée) : n'accepter le port 443 que depuis les adresses Cloudflare.

---

## 8. Programmes permanents (Supervisor)

### `/etc/supervisor/conf.d/astore.conf`

```ini
[program:astore-web]
command=/usr/bin/pnpm start --port 3000
directory=/var/www/astore-web
user=astore
environment=NODE_ENV="production"
autostart=true
autorestart=true
stdout_logfile=/var/log/astore/web.log
stderr_logfile=/var/log/astore/web-error.log

[program:astore-reverb]
command=/usr/bin/php artisan reverb:start --host=127.0.0.1 --port=8080
directory=/var/www/astore-api
user=astore
autostart=true
autorestart=true
stdout_logfile=/var/log/astore/reverb.log
stderr_logfile=/var/log/astore/reverb-error.log

; Aujourd'hui, notifications et diffusions sont envoyées immédiatement.
; Ce programme traite les tâches mises en file d'attente si on en ajoute.
[program:astore-queue]
command=/usr/bin/php artisan queue:work --sleep=3 --tries=3 --max-time=3600
directory=/var/www/astore-api
user=astore
autostart=true
autorestart=true
stopwaitsecs=3600
stdout_logfile=/var/log/astore/queue.log
stderr_logfile=/var/log/astore/queue-error.log
```

```bash
sudo mkdir -p /var/log/astore && sudo chown astore:astore /var/log/astore
sudo supervisorctl reread && sudo supervisorctl update
sudo supervisorctl status          # les trois doivent être RUNNING
```

---

## 9. Tâches planifiées

AStore a besoin du planificateur chaque minute : expiration des paiements, versements aux vendeurs, rappels pawaPay perdus, messages WhatsApp, abonnements, taux de change, sauvegardes…

```bash
crontab -e     # en tant qu'utilisateur astore
```

```cron
* * * * * cd /var/www/astore-api && php artisan schedule:run >> /dev/null 2>&1
```

Vérification : `php artisan schedule:list`. Le battement de cœur du planificateur est visible dans **Admin → Santé du système** ; s'il a plus de 10 minutes, le cron ne tourne pas.

---

## 10. Sauvegardes

Déjà programmées dans AStore :
- **Base de données** chaque nuit à 2 h 30.
- **Images** chaque dimanche à 3 h 40.
- Conservation : 14 jours (`BACKUP_KEEP_DAYS`).

Elles sont écrites dans `storage/app/backups` **et** copiées sur le disque défini par `BACKUP_DISK`. Une sauvegarde qui reste uniquement sur le serveur disparaît avec lui : il faut une copie ailleurs.

- Le pilote S3 de Laravel n'est pas encore installé dans le projet : sur ton PC, lancer une fois `composer require league/flysystem-aws-s3-v3`, faire passer les tests, committer, puis mettre à jour le serveur (étape 12).
- Créer un stockage compatible S3 bon marché (Cloudflare R2 ou Backblaze B2), un « bucket » privé.
- Renseigner `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET` (et `AWS_ENDPOINT` pour R2/B2) dans `.env`, avec `BACKUP_DISK=s3`.

**Tester une restauration avant le lancement**, sur une base de test :

```bash
php artisan backup:run
ls -lh storage/app/backups
gunzip -c storage/app/backups/<fichier>.sql.gz | mysql -u astore -p astore_restore_test
```

Une sauvegarde jamais restaurée n'est pas une sauvegarde.

---

## 11. Surveillance

- **Erreurs** : Sentry (`SENTRY_LARAVEL_DSN`), alerte par e-mail à chaque nouvelle erreur.
- **Disponibilité** : un service gratuit (UptimeRobot, Better Stack) qui appelle `https://api.astorego.com/up` et `https://astorego.com` toutes les 5 minutes et prévient par e-mail ou SMS.
- **Santé interne** : **Admin → Santé du système** et `php artisan astore:preflight`.
- **Journaux** : `storage/logs/laravel.log` et `/var/log/astore/`.

---

## 12. Mettre à jour le site (à chaque nouvelle version)

```bash
# API
cd /var/www/astore-api
php artisan down --retry=60
git pull
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache && php artisan event:cache
php artisan up
sudo supervisorctl restart astore-reverb astore-queue

# Site
cd /var/www/astore-web
git pull
pnpm install --frozen-lockfile
pnpm build
sudo supervisorctl restart astore-web
```

Toujours lancer `php artisan test` sur ton PC **avant** de pousser une version, et faire une sauvegarde (`php artisan backup:run`) avant une migration en production.

---

## 13. En cas de problème

| Symptôme | Première vérification |
|---|---|
| Page blanche ou erreur 502 | `sudo supervisorctl status`, puis `/var/log/astore/web-error.log` |
| Erreur 500 côté API | `storage/logs/laravel.log`, Sentry |
| Le suivi en direct ne bouge plus | `astore-reverb` en marche ? WebSockets activés dans Cloudflare ? |
| Paiements bloqués « en attente » | cron actif ? `php artisan payments:reconcile` à la main ; tableau de bord pawaPay |
| Images absentes | `php artisan storage:link`, `PUBLIC_STORAGE_URL` |
| Tout le monde bloqué par « trop de requêtes » | fichier `cloudflare-real-ip.conf` présent et Nginx rechargé |
| Changement de `.env` sans effet | `php artisan config:cache` puis redémarrer les programmes |
