"""Tests API publique, recherche avancée, commentaires, RSS, sitemap et healthcheck."""


def test_public_frontpage_search_and_seo_endpoints(csrf_client, base_editorial):
    fp = csrf_client.get("/api/v1/public/frontpage/")
    assert fp.status_code == 200
    assert len(fp.data["articles"]) == 2

    search = csrf_client.get("/api/v1/public/articles/?q=gratuit&category=politique")
    assert search.status_code == 200
    assert search.data["count"] == 1
    assert search.data["results"][0]["slug"] == "article-libre"

    sitemap = csrf_client.get("/sitemap.xml")
    assert sitemap.status_code == 200
    assert "article-libre" in sitemap.content.decode("utf-8")

    rss = csrf_client.get("/rss.xml")
    assert rss.status_code == 200
    assert "Article gratuit" in rss.content.decode("utf-8")

    health = csrf_client.get("/health/")
    assert health.status_code == 200
    assert health.data["status"] == "ok"


def test_uniform_error_format_on_404(csrf_client):
    res = csrf_client.get("/api/v1/public/articles/inexistant/")
    assert res.status_code == 404
    assert "error" in res.data
    assert set(res.data["error"].keys()) == {"code", "message", "details", "status_code"}
