# Le Méridien — Plateforme éditoriale & Magazine d’actualités

> *« L’information vérifiée, le recul en plus. »*

**Le Méridien** est une application web éditoriale complète de niveau média professionnel, entièrement rédigée en **français**, combinant une interface publique rapide (PWA installable, lecture confortable, paywall serveur) et un back-office de rédaction complet (`/redaction`) doté d’un contrôle d’accès à 9 rôles.

Aucune donnée métier ni aucun jeton d’authentification n’est stocké dans `localStorage` ou `sessionStorage` : toute la persistance passe par l’API REST Django et PostgreSQL.

---

## Sommaire

1. [Architecture et pile technique](#architecture-et-pile-technique)
2. [Rôles éditoriaux et permissions (RBAC)](#rôles-éditoriaux-et-permissions-rbac)
3. [Variables d’environnement](#variables-denvironnement)
4. [Installation et démarrage en développement](#installation-et-démarrage-en-développement)
5. [Déploiement avec Docker Compose & Celery](#déploiement-avec-docker-compose--celery)
6. [Authentification « Se connecter avec Google » (OIDC + PKCE)](#authentification--se-connecter-avec-google--oidc--pkce)
7. [Tests, qualité et vérifications](#tests-qualité-et-vérifications)
8. [Points de terminaison & SEO](#points-de-terminaison--seo)
9. [Sécurité et protection des données](#sécurité-et-protection-des-données)

---

## Architecture et pile technique

- **Frontend (`/src`)** : React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, TanStack React Query, React Router 7 (découpage paresseux `React.lazy` + `Suspense`), Recharts, Lucide React, Workbox PWA (`vite-plugin-pwa`).
- **Backend (`/backend`)** : Django 5.1, Django REST Framework, PostgreSQL 16 (SQLite possible en dev local via `USE_SQLITE_DEV=true`), Redis 7, Celery (worker & beat), `djangorestframework-simplejwt` en cookies `httpOnly`, `django-filter`, `drf-spectacular` (OpenAPI 3 / Swagger), `nh3`, Argon2 (`argon2-cffi`), `google-auth`.
- **Infrastructure** : `docker-compose.yml` (PostgreSQL, Redis, Django/Gunicorn, Celery worker, Celery beat, Nginx) et `nginx/nginx.conf`.

### Organisation du dépôt

```text
├── backend/
│   ├── apps/
│   │   ├── accounts/      # Utilisateurs, 9 rôles RBAC, JWT cookies httpOnly, OIDC Google, favoris & historique
│   │   ├── business/      # Abonnements, régie publicitaire, demandes annonceurs, carrières, chiffre du jour, tâches, logs
│   │   ├── common/        # Nettoyage HTML/blocs, validation URL/flottants, throttles, /health/, /robots.txt, /sitemap.xml, /rss.xml
│   │   ├── community/     # Commentaires (profondeur ≤ 2), sondages, vidéos, podcasts, galeries, newsletters, contact & tuyaux anonymes
│   │   └── editorial/     # Articles (blocs JSON), workflow Option B, révisions, notes internes, dossiers, directs, médias
│   ├── config/            # Paramètres base / dev / prod / test, Celery, routage URL
│   └── tests/             # Suite Pytest (auth, Google OIDC, RBAC, paywall, workflow, formulaires réels, SEO/N+1)
├── nginx/                 # Configuration proxy inverse Nginx
├── public/                # Icônes PWA et manifeste
├── src/
│   ├── api/               # Client fetch avec cookies httpOnly, CSRF et rafraîchissement automatique
│   ├── components/        # Composants éditoriaux, lecteurs audio/vidéo, saisie mot de passe sécurisée
│   ├── context/           # État applicatif relié à l’API et à React Query
│   ├── hooks/             # Hooks React Query publics et CMS
│   ├── i18n/              # Textes français centralisés
│   └── pages/             # Pages publiques et back-office /redaction (chargées à la demande)
├── AUDIT.md               # Rapport d’audit technique, sécuritaire et fonctionnel
├── DECISIONS.md           # Décisions d’architecture et règles métier validées
└── CHANGELOG.md           # Historique détaillé des corrections par lot
```

---

## Rôles éditoriaux et permissions (RBAC)

Le back-office `/redaction` et l’API appliquent 9 rôles distincts vérifiés côté serveur :

| Rôle | Accès principal |
| :--- | :--- |
| `administrateur` | Tous les droits (utilisateurs, rôles, paramètres, publication directe, suppression, journaux). |
| `redacteur_en_chef` | Publication/programmation directe (`Option B`), réorganisation de la Une, gestion rédaction, offres d’emploi & candidatures. |
| `editeur` | Relecture, validation, publication/programmation directe (`Option B`), mise à jour de la Une et du Chiffre du jour, modération. |
| `journaliste` | Rédaction et édition de ses propres brouillons, soumission en relecture (`brouillon → relecture`), ajout de vidéos/podcasts et flashs en direct. |
| `correspondant` | Soumission de brouillons et passage en relecture sur ses propres articles uniquement. |
| `photographe` | Téléversement, recadrage et gestion de la médiathèque (`/cms/media/`). |
| `moderateur` | Modération des commentaires et suivi des messages lecteurs (`/contact`). |
| `responsable_pub` | Gestion des campagnes publicitaires et des demandes annonceurs (`/publicite`). |
| `lecteur` | Lecture publique/abonnée, favoris serveur, historique, commentaires, votes de sondages. Accès CMS interdit (`403`). |

---

## Variables d’environnement

### Racines (`.env.example` → `.env`)
- `GEMINI_API_KEY` *(optionnel)* : clé serveur si des appels Gemini sont activés ultérieurement.
- `APP_URL` : URL publique de l’application.
- `VITE_API_PROXY_TARGET` *(dev uniquement, défaut `http://127.0.0.1:8000`)* : cible du proxy Vite pour `/api`, `/media`, `/robots.txt`, `/sitemap.xml`, `/rss.xml`, `/health`.

### Backend (`backend/.env.example` → `backend/.env`)
- `DJANGO_SECRET_KEY` : clé secrète robuste (≥ 50 caractères aléatoires en production).
- `DJANGO_DEBUG` : `True` en dev, `False` en production.
- `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL` : hôtes et origines autorisées.
- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT` : connexion PostgreSQL (ou `USE_SQLITE_DEV=true` en dev local).
- `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` : URLs Redis pour le cache et Celery (`redis://redis:6379/...`).
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SOCIAL_REDIRECT_ALLOWLIST`, `GOOGLE_ALLOWED_DOMAINS` : configuration OIDC Google.

---

## Installation et démarrage en développement

### 1. Backend Django

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
export DJANGO_SETTINGS_MODULE=config.settings.dev
export USE_SQLITE_DEV=true
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8000
```

> `seed_demo` crée 42 articles, les rubriques, dossiers, offres d’emploi, le Chiffre du jour et les 9 comptes de démonstration en générant des mots de passe aléatoires affichés une seule fois dans le terminal.

### 2. Frontend React + Vite (port 3000)

```bash
npm install
npm run dev
```

L’application est accessible sur `http://localhost:3000`.

---

## Déploiement avec Docker Compose & Celery

```bash
# 1. Préparer les fichiers d'environnement
cp .env.example .env
cp backend/.env.example backend/.env

# 2. Construire les assets frontend
npm install && npm run build

# 3. Démarrer PostgreSQL, Redis, Django, Celery worker, Celery beat et Nginx
docker compose up -d --build

# 4. Initialiser les données de démonstration
docker compose exec backend python manage.py seed_demo
```

Les tâches asynchrones (confirmation newsletter double opt-in, dispatch des campagnes, publication automatique des articles programmés, calcul des statistiques) sont exécutées par `celery -A config worker -l info` et planifiées par `celery -A config beat -l info`.

---

## Authentification « Se connecter avec Google » (OIDC + PKCE)

Le flux utilise **Authorization Code + PKCE (S256)** :
1. Le frontend sollicite `/api/v1/auth/google/start/` (génération serveur de `state`, `nonce` et `code_verifier`).
2. Après retour sur `/auth/google/callback`, le backend échange le code auprès de Google, vérifie la signature cryptographique (`google-auth`), `iss`, `aud`, `exp`, `nonce` et `email_verified`.
3. Le backend émet ses propres cookies JWT `httpOnly` (`meridien_access`, `meridien_refresh`).
4. Les nouveaux comptes Google reçoivent le rôle `lecteur`. Les membres de la rédaction doivent être autorisés explicitement par un administrateur (`allow_google_login`).

---

## Tests, qualité et vérifications

### Backend
```bash
# Lint Python
ruff check backend/

# Suite de tests complète avec couverture
DJANGO_SETTINGS_MODULE=config.settings.test pytest backend/tests --cov=apps --cov-report=term-missing

# Vérification de cohérence des migrations
DJANGO_SETTINGS_MODULE=config.settings.dev USE_SQLITE_DEV=true python3 backend/manage.py makemigrations --check --dry-run

# Audit de sécurité Django (settings.prod)
DJANGO_SETTINGS_MODULE=config.settings.prod python3 backend/manage.py check --deploy
```

### Frontend
```bash
# Vérification TypeScript stricte
npx tsc --noEmit

# Build de production et génération du Service Worker
npm run build
```

---

## Points de terminaison & SEO

- **API REST v1** : `/api/v1/` (`auth/`, `public/`, `reader/`, `cms/`)
- **Schéma OpenAPI & Swagger** : `/api/schema/` et `/api/docs/`
- **Santé système** : `/health/` (vérifie PostgreSQL et Redis)
- **SEO** : `/robots.txt` (interdit `/redaction/`, `/api/`, `/admin/`), `/sitemap.xml`, `/rss.xml`

---

## Sécurité et protection des données

- **Cookies JWT `httpOnly` + `SameSite` + CSRF** : rotation et révocation (`token_blacklist`) à chaque rafraîchissement et déconnexion ; zéro jeton ou secret en `localStorage`/`sessionStorage`.
- **Mots de passe** : hachage **Argon2**, minimum 8 caractères (majuscule, minuscule, chiffre, caractère spécial, vérification anti-données personnelles et dictionnaire courant français via `@zxcvbn-ts`), verrouillage temporaire après échecs répétés.
- **Validation & assainissement** : assainissement `nh3`, validation stricte des URL (`http`/`https`, rejet de `javascript:`, `data:` et `//...`), validation des valeurs numériques finies sur les graphiques, limitation stricte de profondeur des réponses aux commentaires (≤ 2 niveaux).
- **Anti-spam & anonymat** : champ honeypot `website` et `InquiryRateThrottle` sur les formulaires publics ; isolation stricte de `AnonymousTip` (aucune adresse IP, aucun `User-Agent`, aucun compte utilisateur, horodatage limité au jour) séparé de `ContactMessage`.
