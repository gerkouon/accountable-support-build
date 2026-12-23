from datetime import UTC, datetime, timedelta

import pytest

from support.sla_targets import with_sla

NOW = datetime(2026, 3, 1, 12, tzinfo=UTC)
HOUR = timedelta(hours=1)


def sla(age, priority="high", replied=None, solved=None):
    created = NOW - age
    return with_sla(
        {
            "priority": priority,
            "created_at": created,
            "first_replied_at": None if replied is None else created + replied,
            "solved_at": None if solved is None else created + solved,
        },
        NOW,
    )


@pytest.mark.parametrize(
    ("priority", "reply", "solve"),
    [
        ("urgent", 1, 4),
        ("high", 4, 24),
        ("normal", 8, 72),
        ("low", 24, 168),
    ],
)
def test_due_times_follow_the_priority(priority, reply, solve):
    found = sla(timedelta(0), priority)
    assert found["reply_sla"]["due_at"] == NOW + reply * HOUR
    assert found["solve_sla"]["due_at"] == NOW + solve * HOUR


@pytest.mark.parametrize(
    ("age", "state"),
    [(2, "ok"), (3, "close"), (4, "close"), (4.01, "breached")],
)
def test_a_running_clock(age, state):
    assert sla(age * HOUR)["reply_sla"]["state"] == state


def test_an_answer_stops_the_clock():
    on_time = sla(100 * HOUR, replied=HOUR, solved=2 * HOUR)
    assert (on_time["reply_sla"]["state"], on_time["solve_sla"]["state"]) == ("met", "met")
    assert not on_time["breached"]

    late = sla(100 * HOUR, replied=5 * HOUR, solved=6 * HOUR)
    assert late["reply_sla"]["state"] == "breached"
    assert late["breached"]


def test_solving_without_a_reply_stops_the_reply_clock():
    assert sla(100 * HOUR, solved=HOUR)["reply_sla"]["state"] == "met"


def test_the_list_filters_to_breached_tickets(client):
    everything = client.get("/api/tickets").json()["tickets"]
    breached = client.get("/api/tickets", params={"sla": "breached"}).json()["tickets"]
    assert 0 < len(breached) < len(everything)
    assert [t["number"] for t in breached] == [t["number"] for t in everything if t["breached"]]
    for ticket in breached:
        assert "breached" in (ticket["reply_sla"]["state"], ticket["solve_sla"]["state"])


def test_a_new_ticket_has_its_targets(client):
    ticket = client.post(
        "/api/tickets",
        json={"subject": "Till", "contact_id": 1, "priority": "urgent", "message": "Stuck."},
    ).json()
    assert ticket["reply_sla"]["state"] == ticket["solve_sla"]["state"] == "ok"
    assert not ticket["breached"]


def test_the_ticket_page_has_the_targets_and_follows_a_priority_change(client):
    ticket = client.post(
        "/api/tickets",
        json={"subject": "Till", "contact_id": 1, "priority": "low", "message": "Stuck."},
    ).json()
    url = f"/api/tickets/{ticket['number']}"
    before = client.get(url).json()["solve_sla"]["due_at"]
    after = client.patch(url, json={"priority": "urgent"}).json()["solve_sla"]["due_at"]
    assert datetime.fromisoformat(before) - datetime.fromisoformat(after) == 164 * HOUR
