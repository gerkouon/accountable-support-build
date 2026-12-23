import pytest
from fastapi.testclient import TestClient

from support.main import create_app


def add_ticket(client, assignee_id=1):
    response = client.post(
        "/api/tickets",
        json={
            "subject": "Till drawer will not open",
            "contact_id": 1,
            "assignee_id": assignee_id,
            "message": "It is stuck.",
        },
    )
    assert response.status_code == 201
    return f"/api/tickets/{response.json()['number']}"


def add_entry(client, url, kind, body="Some words."):
    response = client.post(f"{url}/entries", json={"kind": kind, "body": body})
    assert response.status_code == 201
    return response.json()


def change(client, url, **values):
    response = client.patch(url, json=values)
    assert response.status_code == 200
    return response.json()


def kinds(ticket):
    return [entry["kind"] for entry in ticket["entries"]]


def test_shows_the_conversation_oldest_first(client):
    solved = client.get("/api/tickets", params={"status": "solved"}).json()["tickets"][0]
    ticket = client.get(f"/api/tickets/{solved['number']}").json()
    times = [entry["created_at"] for entry in ticket["entries"]]
    assert times == sorted(times)
    assert kinds(ticket)[0] == "customer"
    assert {"reply", "status"} <= set(kinds(ticket))
    assert ticket["contact_email"].endswith(".example")


def test_a_note_does_not_answer_the_ticket(client):
    url = add_ticket(client)
    ticket = add_entry(client, url, "note")
    assert ticket["first_replied_at"] is None
    assert ticket["status"] == "new"
    assert ticket["entries"][-1]["author_name"]


def test_the_first_reply_sets_when_the_ticket_was_answered(client):
    url = add_ticket(client)
    first = add_entry(client, url, "reply")
    assert first["first_replied_at"] == first["entries"][1]["created_at"]
    assert first["status"] == "open"
    assert kinds(first) == ["customer", "reply", "status"]

    second = add_entry(client, url, "reply")
    assert second["first_replied_at"] == first["first_replied_at"]


def test_the_customers_answer_reopens_a_waiting_ticket(client):
    url = add_ticket(client, assignee_id=None)
    change(client, url, status="waiting")
    ticket = add_entry(client, url, "customer", "Here it is.")
    assert ticket["status"] == "open"
    assert ticket["first_replied_at"] is None
    assert ticket["entries"][-2]["author_name"] is None


@pytest.mark.parametrize("kind", ["reply", "note"])
def test_an_unassigned_ticket_has_nobody_to_write_as(client, kind):
    url = add_ticket(client, assignee_id=None)
    response = client.post(f"{url}/entries", json={"kind": kind, "body": "Hello."})
    assert response.status_code == 422
    assert kinds(client.get(url).json()) == ["customer"]


def test_records_every_change(client):
    url = add_ticket(client)
    old_name = client.get(url).json()["assignee_name"]
    ticket = change(client, url, priority="urgent", assignee_id=None, status="solved")
    assert (ticket["priority"], ticket["status"], ticket["assignee_id"]) == (
        "urgent",
        "solved",
        None,
    )
    assert ticket["solved_at"]
    changes = [(e["kind"], e["old_value"], e["new_value"]) for e in ticket["entries"][1:]]
    assert changes == [
        ("priority", "normal", "urgent"),
        ("assignee", old_name, None),
        ("status", "new", "solved"),
    ]

    reopened = change(client, url, status="open")
    assert reopened["solved_at"] is None


def test_setting_the_same_value_records_nothing(client):
    url = add_ticket(client)
    ticket = change(client, url, priority="normal", status="new", assignee_id=1)
    assert kinds(ticket) == ["customer"]


def test_changes_survive_a_restart(tmp_path):
    path = tmp_path / "support.db"
    with TestClient(create_app(path)) as client:
        url = add_ticket(client)
        add_entry(client, url, "reply", "We are on it.")
        change(client, url, priority="high")

    with TestClient(create_app(path)) as client:
        ticket = client.get(url).json()
        assert ticket["priority"] == "high"
        assert kinds(ticket) == ["customer", "reply", "status", "priority"]


@pytest.mark.parametrize(
    "changes",
    [{"status": "closed"}, {"status": None}, {"priority": None}, {"assignee_id": 999}],
)
def test_rejects_bad_changes(client, changes):
    url = add_ticket(client)
    assert client.patch(url, json=changes).status_code == 422
    assert kinds(client.get(url).json()) == ["customer"]


@pytest.mark.parametrize("entry", [{"kind": "reply", "body": " "}, {"kind": "status", "body": "x"}])
def test_rejects_bad_entries(client, entry):
    url = add_ticket(client)
    assert client.post(f"{url}/entries", json=entry).status_code == 422


def test_unknown_ticket(client):
    assert client.get("/api/tickets/9999").status_code == 404
    assert client.patch("/api/tickets/9999", json={"status": "open"}).status_code == 404
    entry = {"kind": "customer", "body": "Hi."}
    assert client.post("/api/tickets/9999/entries", json=entry).status_code == 404
