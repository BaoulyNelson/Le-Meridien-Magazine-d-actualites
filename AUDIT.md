# Audit intégral de la plateforme « Le Méridien »

**Périmètre :** Frontend React 19 / Vite 8 / TypeScript (`/src`) + Backend Django 5.1 / DRF (`/backend`) + Déploiement Nginx / Docker / PWA.  
**Objectif :** Vérifier la cohérence architecturale, le contrôle d’accès RBAC sur les 9 rôles, la sécurité applicative, l’absence de simulations côté client, les performances SQL/bundle et le SEO technique.

---

## 1. Synthèse des constats par niveau de criticité

| ID | Gravité | Domaine | Anomalie confirmée | Localisation | Statut |
|---|---|---|---|---|---|
| **A-01** | **P0** | Authentification / Django 5 | `PBKDF2SHA256PasswordHasher` absent du module `hashers` sous Django 5 dans `PASSWORD_HASHERS` (échec potentiel de secours au hachage). | `backend/config/settings/base.py:92` | Corrigé (Lot 1) |
| **A-02** | **P0** | Validation / Stabilité | Bloc `chart` acceptant `NaN`, `Infinity`, booléens ou chaînes non numériques, provoquant un `ValueError`/`500` lors de la sérialisation JSON. | `backend/apps/common/sanitization.py` | Corrigé (Lot 1) |
| **A-03** | **P0** | RBAC CMS | `CmsLiveBlogViewSet` et `CmsTaskViewSet` utilisaient uniquement `CanAccessCms`, autorisant modérateurs/photographes/pub à créer des directs ou tâches. | `backend/apps/editorial/views.py`, `backend/apps/business/views.py` | Corrigé (Lot 1) |
| **A-04** | **P0** | Build / Assets | `copy-unbundled-src-assets` utilisait `process.cwd()` en dur dans `vite.config.ts`. | `vite.config.ts` | Corrigé (Lot 1) |
| **A-05** | **P0** | Workflow éditorial | Décalage entre le backend (`WORKFLOW_TRANSITIONS` imposant `brouillon -> relecture -> valide -> publie`) et l’interface (`CmsArticleEditorModule` affichant `Publier maintenant` directement, `Enregistrer brouillon` déclenchant un `403` sur un article déjà publié, `CmsWorkflowModule` omettant la publication directe). Absence d’exposition API de `allowed_transitions`. | `backend/apps/editorial/{permissions.py,serializers.py,views.py}`, `src/pages/cms/CmsEditorialModules.tsx` | Corrigé (Lot 2) |
| **A-06** | **P0** | Sécurité URL / Redirection | `validate_safe_url()` autorise les URL protocol-relative (`//exemple.com`) via `startswith("/")`. | `backend/apps/common/sanitization.py:45` | Corrigé (Lot 2) |
| **A-07** | **P1** | Formulaires simulés | 3 formulaires publics ne disposent d’aucun modèle ni endpoint réel (simple toast client) : demande de kit média (`/publicite`), contact non anonyme (`/contact`), candidatures carrières (`/carrieres` avec offres figées). | `src/pages/ReaderAndServicePages.tsx`, `src/pages/InstitutionalAndLegalPages.tsx` | Corrigé (Lot 3) |
| **A-08** | **P1** | Données & lecteurs simulés | « Chiffre du jour » codé en dur (`198 GW` dans `HomePage.tsx`) ; lecteur vidéo affichant une bannière simulée (`VideosPage`) ; lecteur podcast et écoute audio d’article utilisant des `setInterval` factices sans source HTML5/Web Speech réelle. | `src/pages/HomePage.tsx`, `src/pages/MediaAndLivePages.tsx`, `src/components/layout/CookieAndPodcastBars.tsx`, `src/pages/ArticlePage.tsx` | Corrigé (Lot 3) |
| **A-09** | **P1** | Commentaires | L’auteur authentifié ne voit pas ses propres commentaires `en_attente` ; aucune limite serveur de profondeur de réponse (niveaux ≤ 2 requis). | `backend/apps/community/views.py`, `src/pages/ArticlePage.tsx` | Corrigé (Lot 4) |
| **A-10** | **P1** | Performances SQL (N+1) | `AuthorProfileSerializer.article_count` exécute `articles.count` par auteur ; `DossierSerializer.get_article_ids` exécute `values_list()` en contournant le `prefetch_related` ; `PublicArticleViewSet` précharge `revisions` et `internal_notes` sur la liste ; index composite manquant sur `Comment(article, status, created_at)`. | `backend/apps/editorial/{serializers.py,views.py}`, `backend/apps/community/models.py` | Corrigé (Lot 4) |
| **A-11** | **P1** | Cohérence éditoriale & validation | `AdCampaignSerializer` ne valide pas `end_date >= start_date` ; `CmsArticleEditorModule` initialise `authorId` à `""` si les journalistes arrivent après le montage ; `CategoryPage` ne réinitialise pas `visibleCount` lors d’un changement de rubrique/filtre. | `backend/apps/business/serializers.py`, `src/pages/cms/CmsEditorialModules.tsx`, `src/pages/CategoryPage.tsx` | Corrigé (Lots 2–4) |
| **A-12** | **P2** | SEO technique | Absence de `/robots.txt` côté Django, proxy Vite et configuration Nginx. | `backend/apps/common/views.py`, `backend/config/urls.py`, `vite.config.ts`, `nginx/nginx.conf` | Corrigé (Lot 4) |
| **A-13** | **P2** | Bundle & Code Splitting | `App.tsx` importe toutes les pages et le back-office `/redaction` de façon synchrone ; `vite.config.ts` ne définit pas de découpage `codeSplitting` (chunk unique > 2 Mo). | `src/App.tsx`, `vite.config.ts` | Corrigé (Lot 5) |

---

## 2. Audit sur les 15 axes de contrôle

1. **Architecture frontend & backend** : Séparation nette React 19 SPA (`/src`) et Django 5.1 / DRF (`/backend`). Le routage SPA et le proxy `/api`, `/media`, `/sitemap.xml`, `/rss.xml`, `/health` sont alignés. Manque `/robots.txt` et le découpage en chunks paresseux de `/redaction`.
2. **Authentification & sessions** : JWT en cookies `HttpOnly` + `SameSite` + CSRF (`X-CSRFToken`), rotation et blacklist des refresh tokens, Argon2id prioritaire, verrouillage après échecs répétés, vérification d’email et réinitialisation avec jetons signés, flux Google OIDC PKCE avec vérification complète côté serveur (`iss`, `aud`, `exp`, `email_verified`, `nonce`). Aucun jeton dans `localStorage`/`sessionStorage`.
3. **RBAC (9 rôles)** : `administrateur`, `redacteur_en_chef`, `editeur`, `journaliste`, `correspondant`, `photographe`, `moderateur`, `responsable_pub`, `lecteur`. Vérifié côté serveur par `accounts/permissions.py` et `editorial/permissions.py` (durci en Lot 1 sur directs et tâches, à compléter avec le workflow Option B en Lot 2).
4. **Stockage navigateur** : Strictement limité aux préférences visuelles (`theme`, `text_size`, consentement cookies) et au cache Workbox hors-ligne des favoris issus de l’API.
5. **Formulaires & saisie publique** : `PasswordInput` unifié (œil accessible ≥ 44 px, réinitialisation automatique), indicateur `zxcvbn` avec politique 8 caractères + 4 classes. Trois formulaires publics (kit média, contact non anonyme, carrières) sont encore simulés et doivent recevoir modèles, API, anti-spam honeypot et limitations de débit (Lot 3).
6. **Anonymat des lanceurs d’alerte** : `AnonymousTip` ne stocke ni adresse IP, ni `User-Agent`, ni clé utilisateur, avec granularité temporelle limitée au jour (`DateField`). À préserver strictement séparé du nouveau modèle `ContactMessage`.
7. **Mur d’abonnement (Paywall)** : Appliqué côté serveur dans `ArticleDetailSerializer.get_blocks()` (troncature à 2 blocs pour visiteurs et lecteurs non abonnés).
8. **Assainissement & téléversements** : `nh3` pour le HTML/texte, validation stricte des 10 types de blocs JSON, vérification MIME réelle via `python-magic` + Pillow + renommage UUID. Correction requise sur `//` dans `validate_safe_url`.
9. **Workflow éditorial** : Gestion de concurrence optimiste via `version` + `ETag` + `409 Conflict` fonctionnelle. Règles de transition à aligner sur l’Option B avec exposition de `allowed_transitions` (Lot 2).
10. **Commentaires & communauté** : Signalement et votes utiles/inutiles opérationnels. Visibilité des commentaires `en_attente` pour leur auteur et plafond de profondeur ≤ 2 à implémenter côté serveur et interface (Lot 4).
11. **Médias audio / vidéo & synthèse vocale** : Remplacement des minuteurs simulés par `<video controls>`, `<audio>` réel via URL média vérifiée (ou état honnête « Source non disponible ») et `window.speechSynthesis` (Lot 3).
12. **Base de données & requêtes SQL** : Plusieurs N+1 détectés sur la Une, les auteurs, les dossiers et les listes d’articles, plus un index composite manquant sur les commentaires (Lot 4).
13. **SEO & accessibilité** : Balises sémantiques, JSON-LD, `sitemap.xml`, `rss.xml`, titres dynamiques et contrastes validés ; ajout requis de `/robots.txt` (Lot 4).
14. **PWA & Service Worker** : `vite-plugin-pwa` génère `sw.js` et le manifeste ; stratégie `NetworkFirst` pour favoris et API publique. Vérifier la compatibilité après découpage `manualChunks` (Lot 5).
15. **Déploiement & dépendances** : Vérification finale prévue via `manage.py check --deploy`, `pip-audit` et `npm audit` (Lot 5).

---

## 3. Matrice Rôles × Endpoints principaux (`/api/v1/`)

| Endpoint | Visiteur | Lecteur | Photo. | Modér. | Resp. Pub | Journ. / Corresp. | Éditeur | Réd. en chef | Admin |
|---|---|---|---|---|---|---|---|---|---|
| `GET /public/*` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `POST /public/tips/`, `/contact/`, `/ad-inquiries/`, `/careers/apply/` | 201 | 201 | 201 | 201 | 201 | 201 | 201 | 201 | 201 |
| `GET/POST /reader/*`, `POST /public/articles/*/comments/`, `.../vote/` | 401 | 200/201 | 200/201 | 200/201 | 200/201 | 200/201 | 200/201 | 200/201 | 200/201 |
| `GET/POST/PATCH /cms/articles/` | 401 | 403 | 403 | 403 | 403 | Propres non publiés | Oui | Oui | Oui |
| `DELETE /cms/articles/{id}/` | 401 | 403 | 403 | 403 | 403 | 403 | 403 | Oui | Oui |
| `POST /cms/articles/{id}/workflow/` | 401 | 403 | 403 | 403 | 403 | `brouillon→relecture` | Option B complète | Option B complète | Option B complète |
| `POST /cms/live-blogs/{id}/updates/` | 401 | 403 | 403 | 403 | 403 | Oui | Oui | Oui | Oui |
| `POST/PATCH/DELETE /cms/live-blogs/` | 401 | 403 | 403 | 403 | 403 | 403 | Oui | Oui | Oui |
| `GET/POST/PATCH/DELETE /cms/media/` | 401 | 403 | Oui | 403 | 403 | 403 | 403 | Oui | Oui |
| `POST/PATCH/DELETE /cms/videos/`, `/cms/podcasts/` | 401 | 403 | 403 | 403 | 403 | Oui | Oui | Oui | Oui |
| `GET/POST /cms/comments/*/moderate/`, `/cms/contact-messages/` | 401 | 403 | 403 | Oui | 403 | 403 | Oui | Oui | Oui |
| `GET/POST/PATCH /cms/ads/`, `/cms/ad-inquiries/` | 401 | 403 | 403 | 403 | Oui | 403 | 403 | Oui | Oui |
| `PUT /cms/frontpage/`, `/cms/key-figure/` | 401 | 403 | 403 | 403 | 403 | 403 | Oui | Oui | Oui |
| `GET/POST/PATCH /cms/users/`, `/cms/careers/*` | 401 | 403 | 403 | 403 | 403 | 403 | 403 | Oui | Oui |
| `PUT /cms/settings/` | 401 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | Oui |
