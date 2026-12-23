import pytest
from fastapi.testclient import TestClient

from support.main import create_app


def tickets(client, **params):
    response = client.get("/api/tickets", params=params)
    assert response.status_code == 200
    return response.json()["tickets"]


def new_ticket(**changes):
    return {
        "subject": "Till drawer will not open",
        "contact_id": 1,
        "priority": "high",
        "assignee_id": None,
        "message": "It is stuck.",
    } | changes


def test_lists_newest_first(client):
    rows = tickets(client)
    assert len(rows) == 150
    created = [row["created_at"] for row in rows]
    assert created == sorted(created, reverse=True)
    assert rows[0]["created_at"].endswith(("Z", "+00:00"))


def test_search_covers_subject_contact_and_organization(client):
    assert all("printer" in row["subject"].lower() for row in tickets(client, q="PRINTER"))
    assert {row["contact_name"] for row in tickets(client, q="elena")} == {"Elena Petrova"}
    assert {row["organization_name"] for row in tickets(client, q="kestrel")} == {
        "Kestrel Freight"
    }
    assert tickets(client, q="100%") == []


@pytest.mark.parametrize(
    ("param", "value", "field"),
    [
        ("status", "waiting", "status"),
        ("priority", "urgent", "priority"),
        ("organization", 3, "organization_id"),
        ("assignee", "2", "assignee_id"),
    ],
)
def test_filters(client, param, value, field):
    rows = tickets(client, **{param: value})
    assert rows
    assert {str(row[field]) for row in rows} == {str(value)}


def test_filters_unassigned(client):
    rows = tickets(client, assignee="none")
    assert rows
    assert all(row["assignee_id"] is None for row in rows)


def test_sorts_priority_by_rank(client):
    ranks = ["low", "normal", "high", "urgent"]
    found = [ranks.index(t["priority"]) for t in tickets(client, sort="priority", order="asc")]
    assert found == sorted(found)


@pytest.mark.parametrize(
    "column", ["number", "subject", "customer", "status", "assignee", "created"]
)
def test_sorts_by_every_column(client, column):
    ascending = tickets(client, sort=column, order="asc")
    descending = tickets(client, sort=column, order="desc")
    assert len(ascending) == len(descending) == 150
    assert ascending != descending


def test_adds_a_ticket_that_survives_a_restart(tmp_path):
    path = tmp_path / "support.db"
    with TestClient(create_app(path)) as client:
        response = client.post("/api/tickets", json=new_ticket())
        assert response.status_code == 201
        added = response.json()
        assert (added["number"], added["status"]) == (1151, "new")

    with TestClient(create_app(path)) as client:
        assert tickets(client, q="till drawer")[0]["number"] == 1151


@pytest.mark.parametrize(
    "changes",
    [
        {"subject": "  "},
        {"message": ""},
        {"contact_id": 999},
        {"assignee_id": 999},
        {"priority": "huge"},
    ],
)
def test_rejects_bad_tickets(client, changes):
    assert client.post("/api/tickets", json=new_ticket(**changes)).status_code == 422
    assert len(tickets(client)) == 150


def test_options(client):
    options = client.get("/api/options").json()
    assert len(options["organizations"]) == 24
    assert len(options["team"]) == 4
