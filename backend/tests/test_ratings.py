import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from support.db import ratings, tickets
from support.main import create_app


def rows(client, **params):
    return client.get("/api/tickets", params=params).json()["tickets"]


def unrated(client):
    """A solved ticket still waiting for its rating."""
    return next(t for t in rows(client) if t["status"] == "solved" and t["rating_score"] is None)


def test_list_shows_ratings_and_links_only_for_solved_tickets(client):
    found = rows(client)
    assert any(t["rating_score"] and t["rating_comment"] for t in found)
    for ticket in found:
        assert (ticket["rating_token"] is not None) == (ticket["status"] == "solved")


def test_a_rating_shows_in_the_list_and_survives_a_restart(tmp_path):
    path = tmp_path / "support.db"
    with TestClient(create_app(path)) as client:
        ticket = unrated(client)
        url = f"/api/rate/{ticket['rating_token']}"
        page = client.get(url).json()
        assert page == {
            "number": ticket["number"],
            "subject": ticket["subject"],
            "contact_name": ticket["contact_name"],
            "solved": True,
            "score": None,
            "comment": None,
        }

        response = client.post(url, json={"score": 4, "comment": "  All good now.  "})
        assert response.status_code == 201
        assert (response.json()["score"], response.json()["comment"]) == (4, "All good now.")

    with TestClient(create_app(path)) as client:
        saved = next(t for t in rows(client) if t["number"] == ticket["number"])
        assert (saved["rating_score"], saved["rating_comment"]) == (4, "All good now.")


def test_a_ticket_is_rated_only_once(client):
    url = f"/api/rate/{unrated(client)['rating_token']}"
    assert client.post(url, json={"score": 5}).status_code == 201
    assert client.post(url, json={"score": 1}).status_code == 409
    assert client.get(url).json()["score"] == 5
    assert client.get(url).json()["comment"] is None


def test_an_unsolved_ticket_cannot_be_rated(client):
    with client.app.state.engine.connect() as db:
        token = db.scalar(select(tickets.c.rating_token).where(tickets.c.status == "open"))
    assert client.get(f"/api/rate/{token}").json()["solved"] is False
    assert client.post(f"/api/rate/{token}", json={"score": 5}).status_code == 409


def test_unknown_link(client):
    assert client.get("/api/rate/nothing").status_code == 404
    assert client.post("/api/rate/nothing", json={"score": 5}).status_code == 404


@pytest.mark.parametrize(
    "body",
    [{}, {"score": 0}, {"score": 6}, {"score": 4.5}, {"score": 3, "comment": "x" * 2001}],
)
def test_rejects_bad_ratings(client, body):
    ticket = unrated(client)
    url = f"/api/rate/{ticket['rating_token']}"
    assert client.post(url, json=body).status_code == 422
    with client.app.state.engine.connect() as db:
        saved = db.execute(select(ratings).where(ratings.c.ticket_id == ticket["number"])).all()
    assert saved == []


def test_sorts_by_rating_with_unrated_tickets_last(client):
    for order in ("asc", "desc"):
        scores = [t["rating_score"] for t in rows(client, sort="rating", order=order)]
        rated = [score for score in scores if score is not None]
        assert rated == sorted(rated, reverse=order == "desc")
        assert scores[: len(rated)] == rated
