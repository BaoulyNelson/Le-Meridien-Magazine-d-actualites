"""Tests workflow éditorial, contrôle de concurrence ETag/version et tâche Celery programmée."""
from datetime import timedelta

from django.utils import timezone

from apps.accounts.models import UserRole
from apps.editorial.models import Article
from apps.editorial.tasks import publish_scheduled_articles


def test_workflow_transitions_controlled_by_role(user_factory, login_as, base_editorial):
    j1 = base_editorial["j_user1"]
    ed = user_factory("ed@lemeridien.demo", UserRole.EDITEUR)

    art = Article.objects.create(
        slug="article-workflow",
        kicker="Test",
        title="Article Workflow",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.BROUILLON,
        author=base_editorial["author1"],
        created_by=j1,
        blocks=[{"id": "b1", "type": "paragraph", "text": "Contenu"}],
    )

    c_j1 = login_as(j1)
    # Le journaliste peut passer en relecture
    r1 = c_j1.post(f"/api/v1/cms/articles/{art.id}/workflow/", {"status": "relecture"}, format="json")
    assert r1.status_code == 200
    assert r1.data["status"] == "relecture"

    # Le journaliste ne peut pas publier directement
    r_forbidden = c_j1.post(f"/api/v1/cms/articles/{art.id}/workflow/", {"status": "publie"}, format="json")
    assert r_forbidden.status_code == 403

    # L'éditeur valide puis publie
    c_ed = login_as(ed)
    r2 = c_ed.post(f"/api/v1/cms/articles/{art.id}/workflow/", {"status": "valide"}, format="json")
    assert r2.status_code == 200
    r3 = c_ed.post(f"/api/v1/cms/articles/{art.id}/workflow/", {"status": "publie"}, format="json")
    assert r3.status_code == 200
    assert r3.data["status"] == "publie"


def test_optimistic_concurrency_etag_conflict(login_as, base_editorial):
    j1 = base_editorial["j_user1"]
    art = Article.objects.create(
        slug="concurrence-etag",
        kicker="Test",
        title="Titre V1",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.BROUILLON,
        author=base_editorial["author1"],
        created_by=j1,
        blocks=[{"id": "b1", "type": "paragraph", "text": "V1"}],
    )
    client = login_as(j1)
    get_res = client.get(f"/api/v1/cms/articles/{art.id}/")
    assert get_res["ETag"] == '"1"'

    # Mise à jour valide avec version 1 -> passe en v2
    ok = client.patch(
        f"/api/v1/cms/articles/{art.id}/",
        {"title": "Titre V2", "version": 1},
        format="json",
    )
    assert ok.status_code == 200
    assert ok.data["version"] == 2

    # Tentative obsolète avec version 1 -> 409 Conflict
    stale = client.patch(
        f"/api/v1/cms/articles/{art.id}/",
        {"title": "Titre obsolète", "version": 1},
        format="json",
    )
    assert stale.status_code == 409


def test_celery_scheduled_publishing(base_editorial):
    art = Article.objects.create(
        slug="article-programme-passe",
        kicker="Test",
        title="Article Programmé",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.PROGRAMME,
        scheduled_for=timezone.now() - timedelta(minutes=5),
        author=base_editorial["author1"],
        created_by=base_editorial["j_user1"],
        blocks=[{"id": "b1", "type": "paragraph", "text": "Texte"}],
    )
    published_count = publish_scheduled_articles()
    assert published_count == 1
    art.refresh_from_db()
    assert art.status == Article.Status.PUBLIE
    assert art.published_at is not None


def test_workflow_option_b_direct_publish_and_allowed_transitions(user_factory, login_as, base_editorial):
    j1 = base_editorial["j_user1"]
    corr = user_factory("corr@lemeridien.demo", UserRole.CORRESPONDANT, "Correspondant")
    ed = user_factory("ed.optb@lemeridien.demo", UserRole.EDITEUR, "Éditeur Option B")
    chief = user_factory("chief.optb@lemeridien.demo", UserRole.REDACTEUR_EN_CHEF, "Rédac Chef")

    art_draft = Article.objects.create(
        slug="article-optb-brouillon",
        kicker="Politique",
        title="Brouillon Option B",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.BROUILLON,
        author=base_editorial["author1"],
        created_by=j1,
        blocks=[{"id": "b1", "type": "paragraph", "text": "Contenu"}],
    )

    # Journaliste : uniquement 'relecture' sur son brouillon, aucune transition une fois en relecture, jamais 'publie'
    c_j1 = login_as(j1)
    detail_j1 = c_j1.get(f"/api/v1/cms/articles/{art_draft.id}/")
    assert detail_j1.status_code == 200
    assert detail_j1.data["allowed_transitions"] == ["relecture"]
    assert (
        c_j1.post(
            f"/api/v1/cms/articles/{art_draft.id}/workflow/",
            {"status": "publie"},
            format="json",
        ).status_code
        == 403
    )

    # Correspondant : ne voit aucune transition sur l'article d'un autre auteur et reçoit 403
    c_corr = login_as(corr)
    detail_corr = c_corr.get(f"/api/v1/cms/articles/{art_draft.id}/")
    assert detail_corr.data["allowed_transitions"] == []
    assert (
        c_corr.post(
            f"/api/v1/cms/articles/{art_draft.id}/workflow/",
            {"status": "relecture"},
            format="json",
        ).status_code
        == 403
    )

    # Éditeur : peut publier directement depuis brouillon (Option B) et toutes les transitions sont journalisées
    c_ed = login_as(ed)
    detail_ed = c_ed.get(f"/api/v1/cms/articles/{art_draft.id}/")
    assert set(detail_ed.data["allowed_transitions"]) == {
        "relecture",
        "valide",
        "programme",
        "publie",
        "archive",
    }
    pub_res = c_ed.post(
        f"/api/v1/cms/articles/{art_draft.id}/workflow/",
        {"status": "publie"},
        format="json",
    )
    assert pub_res.status_code == 200
    assert pub_res.data["status"] == "publie"
    assert pub_res.data["published_at"] is not None
    assert set(pub_res.data["allowed_transitions"]) == {"brouillon", "archive"}

    # Rédacteur en chef : publication directe depuis 'relecture' + retour brouillon depuis 'archive'
    art_rev = Article.objects.create(
        slug="article-optb-relecture",
        kicker="Monde",
        title="Relecture Option B",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.RELECTURE,
        author=base_editorial["author1"],
        created_by=j1,
        blocks=[{"id": "b1", "type": "paragraph", "text": "Contenu"}],
    )
    c_chief = login_as(chief)
    rev_detail = c_chief.get(f"/api/v1/cms/articles/{art_rev.id}/")
    assert "publie" in rev_detail.data["allowed_transitions"]
    assert "programme" in rev_detail.data["allowed_transitions"]
    res_pub_rev = c_chief.post(
        f"/api/v1/cms/articles/{art_rev.id}/workflow/",
        {"status": "publie"},
        format="json",
    )
    assert res_pub_rev.status_code == 200
    assert art_draft.revisions.filter(note__icontains="Publié").exists()
    assert art_rev.revisions.filter(note__icontains="Publié").exists()


def test_superuser_can_schedule_article_and_create_related_fk_entities(
    user_factory, login_as, base_editorial
):
    from django.contrib.auth import get_user_model

    User = get_user_model()
    superuser = User.objects.create_superuser(
        email="superadmin@lemeridien.demo",
        password="SuperAdmin!2026Strong",
        full_name="Super Admin",
    )
    client = login_as(superuser)

    # Le superuser voit bien 'programme' dans allowed_transitions et peut planifier un brouillon
    art = Article.objects.create(
        slug="article-super-planif",
        kicker="Test",
        title="Article à planifier",
        deck="Chapô",
        category=base_editorial["category"],
        status=Article.Status.BROUILLON,
        author=base_editorial["author1"],
        created_by=base_editorial["j_user1"],
        blocks=[{"id": "b1", "type": "paragraph", "text": "Contenu"}],
    )
    detail = client.get(f"/api/v1/cms/articles/{art.id}/")
    assert detail.status_code == 200
    assert "programme" in detail.data["allowed_transitions"]

    future_iso = (timezone.now() + timedelta(days=2)).isoformat()
    sched = client.post(
        f"/api/v1/cms/articles/{art.id}/workflow/",
        {"status": "programme", "scheduled_for": future_iso},
        format="json",
    )
    assert sched.status_code == 200
    assert sched.data["status"] == "programme"
    assert sched.data["scheduled_for"] is not None

    # Création rapide des entités FK (Rubrique, Auteur avec champs optionnels vides, Fil en direct)
    cat_res = client.post(
        "/api/v1/cms/categories/",
        {"name": "Techno", "description": "Innovation et numérique", "accent_color": "#102A43"},
        format="json",
    )
    assert cat_res.status_code == 201

    author_res = client.post(
        "/api/v1/cms/authors/",
        {
            "id": "j-quick-1",
            "name": "Nadia Laurent",
            "role_title": "Journaliste",
            "bio": "",
            "initials": "NL",
            "avatar_bg": "#102A43",
            "beat": "",
            "email": "nadia@lemeridien.demo",
            "location": "",
        },
        format="json",
    )
    assert author_res.status_code == 201
    assert author_res.data["beat"] is None

    live_res = client.post(
        "/api/v1/cms/live-blogs/",
        {
            "id": "lb-quick-1",
            "slug": "direct-techno",
            "title": "Direct Techno",
            "summary": "Suivi en direct",
            "category": cat_res.data["slug"],
            "is_active": True,
        },
        format="json",
    )
    assert live_res.status_code == 201

