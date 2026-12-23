import pytest
from fastapi.testclient import TestClient

from support.main import create_app


def articles(client, **params):
    response = client.get("/api/articles", params=params)
    assert response.status_code == 200
    return response.json()["articles"]


def new_article(**changes):
    return {
        "title": "Resetting a till",
        "category": "Payments",
        "body": "Hold the power button.\n\nWait ten seconds.",
    } | changes


def test_lists_by_title_with_categories(client):
    found = client.get("/api/articles").json()
    titles = [a["title"].lower() for a in found["articles"]]
    assert titles == sorted(titles)
    assert found["total"] == len(titles)
    assert found["categories"] == sorted({a["category"] for a in found["articles"]})


def test_searches_title_category_and_body_for_every_word(client):
    assert any("password" in a["title"].lower() for a in articles(client, q="PASSWORD"))
    assert articles(client, q="bounce message")  # only in a body
    assert articles(client, q="accounts locked")  # category and title
    assert articles(client, q="bounce zebra") == []
    assert articles(client, q="100%") == []


def test_filters_by_category(client):
    assert {a["category"] for a in articles(client, category="Email")} == {"Email"}


def test_shows_the_linked_tickets(client):
    summary = max(articles(client), key=lambda a: a["ticket_count"])
    found = client.get(f"/api/articles/{summary['id']}").json()
    assert len(found["tickets"]) == summary["ticket_count"] > 0


def test_writes_and_edits_an_article_that_survives_a_restart(tmp_path):
    path = tmp_path / "support.db"
    with TestClient(create_app(path)) as client:
        response = client.post("/api/articles", json=new_article())
        assert response.status_code == 201
        added = response.json()
        changed = client.put(
            f"/api/articles/{added['id']}", json=new_article(title="Restarting a till")
        ).json()
        assert changed["created_at"] == added["created_at"]
        assert changed["updated_at"] > added["updated_at"]

    with TestClient(create_app(path)) as client:
        assert [a["title"] for a in articles(client, q="till ten seconds")] == [
            "Restarting a till"
        ]


@pytest.mark.parametrize("field", ["title", "category", "body"])
def test_rejects_blank_fields(client, field):
    before = articles(client)
    blank = new_article(**{field: "  "})
    assert client.post("/api/articles", json=blank).status_code == 422
    assert client.put("/api/articles/1", json=blank).status_code == 422
    assert articles(client) == before


def test_missing_articles_and_tickets(client):
    assert client.get("/api/articles/999").status_code == 404
    assert client.put("/api/articles/999", json=new_article()).status_code == 404
    assert client.get("/api/tickets/999/articles").status_code == 404
    assert client.put("/api/tickets/999/articles/1").status_code == 404
    assert client.put("/api/tickets/1001/articles/999").status_code == 404


def test_links_and_unlinks(client):
    article = client.post("/api/articles", json=new_article()).json()
    url = f"/api/tickets/1001/articles/{article['id']}"
    for _ in range(2):
        assert client.put(url).status_code == 204
    linked = client.get("/api/tickets/1001/articles").json()
    assert [a["id"] for a in linked].count(article["id"]) == 1
    tickets = client.get(f"/api/articles/{article['id']}").json()["tickets"]
    assert [t["number"] for t in tickets] == [1001]

    assert client.delete(url).status_code == 204
    linked = client.get("/api/tickets/1001/articles").json()
    assert article["id"] not in [a["id"] for a in linked]
