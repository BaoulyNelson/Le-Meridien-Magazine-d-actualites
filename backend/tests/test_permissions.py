"""Tests de matrice de permissions DRF pour les 9 rôles côté serveur."""
from apps.accounts.models import UserRole
from apps.editorial.models import Article, LiveBlog


def test_reader_denied_cms_access(user_factory, login_as):
    reader = user_factory("r@lemeridien.demo", UserRole.LECTEUR)
    client = login_as(reader)
    res = client.get("/api/v1/cms/articles/")
    assert res.status_code == 403


def test_journalist_cannot_edit_other_journalist_article_or_delete(login_as, base_editorial):
    j2 = base_editorial["j_user2"]
    draft_j1 = Article.objects.create(
        slug="brouillon-j1",
        kicker="Test",
        title="Brouillon de J1",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.BROUILLON,
        author=base_editorial["author1"],
        created_by=base_editorial["j_user1"],
        blocks=[{"id": "b1", "type": "paragraph", "text": "Texte"}],
    )
    client = login_as(j2)
    # J2 ne peut pas modifier le brouillon de J1
    patch_res = client.patch(f"/api/v1/cms/articles/{draft_j1.id}/", {"title": "Piraté"}, format="json")
    assert patch_res.status_code == 403
    # J2 ne peut pas supprimer d'article
    del_res = client.delete(f"/api/v1/cms/articles/{draft_j1.id}/")
    assert del_res.status_code == 403


def test_photographer_can_access_media_only_not_articles(user_factory, login_as):
    photo = user_factory("photo@lemeridien.demo", UserRole.PHOTOGRAPHE)
    client = login_as(photo)
    assert client.get("/api/v1/cms/media/").status_code == 200
    assert client.get("/api/v1/cms/articles/").status_code == 403


def test_moderator_can_moderate_comments_only(user_factory, login_as):
    mod = user_factory("mod@lemeridien.demo", UserRole.MODERATEUR)
    client = login_as(mod)
    assert client.get("/api/v1/cms/comments/").status_code == 200
    assert client.get("/api/v1/cms/settings/").status_code == 200
    assert client.put("/api/v1/cms/settings/", {"magazine_name": "Autre"}, format="json").status_code == 403


def test_ad_manager_can_create_ads_not_articles(user_factory, login_as):
    pub = user_factory("pub@lemeridien.demo", UserRole.RESPONSABLE_PUB)
    client = login_as(pub)
    res = client.post(
        "/api/v1/cms/ads/",
        {
            "advertiser": "Maison Test",
            "title": "Campagne Test",
            "placement": "banniere_haut",
            "cta_label": "Voir",
            "tagline": "Info partenaire",
            "start_date": "2026-11-01",
            "end_date": "2026-12-01",
            "budget_eur": 1200,
        },
        format="json",
    )
    assert res.status_code == 201
    assert client.get("/api/v1/cms/articles/").status_code == 403


def test_live_blogs_and_tasks_enforce_editorial_rbac(user_factory, login_as, base_editorial):
    live_blog = LiveBlog.objects.create(
        id="live-test-1",
        slug="direct-parlement",
        title="Direct Parlement",
        summary="Suivi des débats.",
        category=base_editorial["category"],
        is_active=True,
    )

    for role, email in [
        (UserRole.MODERATEUR, "mod.live@lemeridien.demo"),
        (UserRole.PHOTOGRAPHE, "photo.live@lemeridien.demo"),
        (UserRole.RESPONSABLE_PUB, "pub.live@lemeridien.demo"),
    ]:
        user = user_factory(email, role)
        client = login_as(user)
        assert (
            client.post(
                "/api/v1/cms/live-blogs/",
                {
                    "id": "live-forbidden",
                    "slug": "direct-interdit",
                    "title": "Direct interdit",
                    "summary": "Résumé",
                    "category": "politique",
                },
                format="json",
            ).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/cms/live-blogs/{live_blog.id}/updates/",
                {"title": "Flash", "content": "Contenu"},
                format="json",
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/cms/tasks/",
                {"title": "Tâche interdite", "due_date": "Demain", "priority": "haute"},
                format="json",
            ).status_code
            == 403
        )

    # Journaliste : peut publier une dépêche dans un fil existant, mais pas créer un fil ou une tâche
    j_client = login_as(base_editorial["j_user1"])
    assert (
        j_client.post(
            f"/api/v1/cms/live-blogs/{live_blog.id}/updates/",
            {"title": "Flash journaliste", "content": "Dépêche vérifiée."},
            format="json",
        ).status_code
        == 201
    )
    assert (
        j_client.post(
            "/api/v1/cms/live-blogs/",
            {
                "id": "live-j",
                "slug": "direct-j",
                "title": "Direct J",
                "summary": "Résumé",
                "category": "politique",
            },
            format="json",
        ).status_code
        == 403
    )
    assert (
        j_client.post(
            "/api/v1/cms/tasks/",
            {"title": "Tâche journaliste", "due_date": "Demain", "priority": "normale"},
            format="json",
        ).status_code
        == 403
    )

    # Éditeur : peut créer un fil en direct, publier un flash et créer une tâche éditoriale
    editor = user_factory("ed.live@lemeridien.demo", UserRole.EDITEUR, "Hélène Éditrice")
    e_client = login_as(editor)
    assert (
        e_client.post(
            "/api/v1/cms/live-blogs/",
            {
                "id": "live-editeur",
                "slug": "direct-editeur",
                "title": "Direct Éditeur",
                "summary": "Suivi",
                "category": "politique",
            },
            format="json",
        ).status_code
        == 201
    )
    assert (
        e_client.post(
            "/api/v1/cms/tasks/",
            {"title": "Relire dossier énergie", "due_date": "18h00", "priority": "haute"},
            format="json",
        ).status_code
        == 201
    )
