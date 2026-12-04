# Journal des modifications (CHANGELOG) — Le Méridien

## [Lot 1] — Correctifs P0 de configuration, validation, RBAC et build Vite
- **`backend/config/settings/base.py`** : Suppression de `PBKDF2SHA256PasswordHasher` invalide sous Django 5 dans `PASSWORD_HASHERS` ; ajout d’un test de régression d’importabilité.
- **`backend/apps/common/sanitization.py`** : Validation stricte des valeurs numériques finies (`_parse_finite_float`) pour les blocs `chart` (rejet HTTP `400` pour `NaN`, `Infinity`, booléens, `None` ou chaînes invalides).
- **`backend/apps/editorial/views.py`** : Durcissement de `CmsLiveBlogViewSet.get_permissions()` (`CanAccessCms` en lecture, `CanWriteEditorial` sur `updates`, `CanPublishEditorial` pour création/modification/suppression de directs) et retrait de l’import inutilisé `UserRole`.
- **`backend/apps/business/views.py`** : Durcissement de `CmsTaskViewSet.get_permissions()` (`CanAccessCms` en lecture/bascule, `CanReviewEditorial` pour création/édition/suppression).
- **`vite.config.ts`** : Utilisation de `configResolved` (`resolvedOutDir`) et `fileURLToPath` dans `copy-unbundled-src-assets`.
- **Tests ajoutés** : `test_base_password_hashers_are_importable_in_django5`, `test_chart_block_rejects_invalid_numbers_with_400`, `test_live_blogs_and_tasks_enforce_editorial_rbac`.

## [Lot 2] — Workflow éditorial Option B, sécurité des URL et cohérence de l’éditeur
- **`backend/apps/editorial/permissions.py`** : Mise en œuvre du workflow éditorial Option B (`editeur`, `redacteur_en_chef`, `administrateur` autorisés à publier/programmer directement depuis `brouillon` ou `relecture` ; `journaliste` et `correspondant` strictement bornés à `brouillon -> relecture` sur leurs propres articles) et fonction `get_allowed_transitions_for_user()`.
- **`backend/apps/editorial/serializers.py` & `views.py`** : Exposition de `allowed_transitions` dans `ArticleListSerializer` / `ArticleDetailSerializer`, validation de l’URL de couverture (`validate_image`), nettoyage de `scheduled_for` lors des transitions hors `programme`, et journalisation de chaque transition (`ArticleRevision` + `ActivityLog`).
- **`backend/apps/common/sanitization.py`** : Rejet des URL protocol-relative (`//...`) et des schémas hors `http`/`https` dans `validate_safe_url()`.
- **Hygiène & migrations** : Retrait de 4 imports inutilisés signalés par `ruff` et génération des migrations de synchronisation `accounts/0004` et `editorial/0002`.
- **`src/types/editorial.ts`, `src/api/client.ts`, `src/pages/cms/CmsEditorialModules.tsx`** : Mapping de `allowedTransitions`, boutons d’action dans l’éditeur et le Kanban pilotés exclusivement par les transitions autorisées (suppression des transitions vers `brouillon` déclenchant des `403` lors d’une simple sauvegarde), filtrage intelligent des actions groupées, et synchronisation asynchrone du `authorId` par défaut.
- **Tests ajoutés** : `test_workflow_option_b_direct_publish_and_allowed_transitions`, `test_protocol_relative_and_unsafe_urls_rejected` (44 tests passants).

## [Lot 3] — Formulaires réels, médias HTML5, lecture vocale et back-office complet
- **`backend/apps/common/sanitization.py` & `throttles.py` & `config/settings/base.py`** : Export de `parse_finite_float`, ajout de `InquiryRateThrottle` (`15/hour`).
- **`backend/apps/business/`** : Modèles, migrations (`0003`), serializers et vues publiques/CMS pour `AdInquiry` (`/public/ad-inquiries/`, `/cms/ad-inquiries/`), `JobOpening` & `JobApplication` (`/public/careers/`, `/public/careers/apply/`, `/cms/job-openings/`, `/cms/job-applications/`), `KeyFigure` (`/cms/key-figure/` et exposition dans `/public/business/`), et validation `end_date >= start_date` sur `AdCampaign` ; amorçage initial dans `seed_demo`.
- **`backend/apps/community/`** : Modèle `ContactMessage` distinct de `AnonymousTip` (`/public/contact/`, `/cms/contact-messages/`), ajout de `video_url` et `audio_url` (validés par `validate_safe_url`), migration `0002`, honeypot `website` uniforme et ViewSets CMS `/cms/videos/` et `/cms/podcasts/`.
- **Frontend React** : Remplacement des formulaires simulés (`AdvertisingPage`, `ContactPage`, `CareersPage`), graphique dynamique du « Chiffre du jour » (`HomePage`), lecteurs HTML5 réels (`VideosPage`, `FloatingPodcastPlayer`), synthèse vocale `window.speechSynthesis` dans `ArticlePage`, et interfaces CMS correspondantes (`CmsAdsModule`, `CmsUsersRolesModule`, `CmsCommentsModule`, `CmsFrontPageModule`, `CmsMultimediaModule`).
- **Tests ajoutés** : `backend/tests/test_lot3_real_features.py` (demandes annonceurs, isolation Contact vs Tuyau anonyme, carrières, chiffre du jour, dates de campagne pub, vidéos et podcasts CMS).

## [Lot 4] — Commentaires (modération/profondeur), requêtes N+1, SEO `/robots.txt` et pagination
- **`backend/apps/community/models.py` & `views.py`** : Ajout de l’index composite `comm_art_stat_created_idx` (migration `community/0003`), visibilité de ses propres commentaires `en_attente` pour l’auteur connecté, rejet des réponses à un parent non approuvé, et limitation stricte à 2 niveaux de réponses (`profondeur_maximale`, HTTP `400`).
- **`src/pages/ArticlePage.tsx`** : Affichage du badge « En attente de modération », rendu hiérarchique sur 2 niveaux de réponses et masquage du bouton « Répondre » au niveau 2.
- **`backend/apps/editorial/views.py` & `serializers.py`** : Élimination des requêtes N+1 sur `AuthorProfile.article_count` (annotation `Count` filtrée sur `publie`), `Dossier.article_ids` (lecture du `Prefetch` en mémoire), `FrontPageConfig.sub_featured_articles` et `PublicArticleViewSet` (`revisions`/`internal_notes` chargés uniquement sur `retrieve`).
- **`backend/apps/common/views.py`, `backend/config/urls.py`, `vite.config.ts`, `nginx/nginx.conf`** : Ajout et routage de `/robots.txt` (`Disallow: /redaction/`, `/api/`, `/admin/` + référence `Sitemap`).
- **`src/pages/CategoryPage.tsx`** : Réinitialisation de `visibleCount` à `6` lors du changement de rubrique ou de filtres.
- **Tests ajoutés** : `backend/tests/test_lot4_comments_seo_n1.py` (visibilité auteur `en_attente`, profondeur max 2, `/robots.txt`, invariance O(1) du nombre de requêtes SQL).

## [Lot 5] — Découpage du bundle, documentation et validation finale
- **`src/App.tsx`** : Chargement paresseux (`React.lazy` + `Suspense`) de toutes les routes publiques et du back-office `/redaction` afin de conserver un bundle initial léger.
- **`vite.config.ts`** : Configuration du découpage Rolldown (`build.rolldownOptions.output.codeSplitting`) isolant `vendor-react`, `vendor-charts`, `vendor-icons` et `vendor-security` (`@zxcvbn-ts`).
- **`README.md`** : Documentation complète en français (architecture, 9 rôles RBAC, variables d’environnement, installation locale, Docker & Celery, OIDC Google, tests et sécurité).



