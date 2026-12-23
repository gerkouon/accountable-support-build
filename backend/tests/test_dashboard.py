from datetime import UTC, datetime, timedelta

from sqlalchemy import insert

from support.db import contacts, make_engine, metadata, organizations, ratings, tickets
from support.routes.dashboard import summarise

NOW = datetime(2026, 3, 18, 12, tzinfo=UTC)  # a Wednesday


def database(tmp_path, *rows):
    engine = make_engine(tmp_path / "dashboard.db")
    metadata.create_all(engine)
    with engine.begin() as db:
        db.execute(insert(organizations).values(id=1, name="Harbor & Pine", industry="x"))
        db.execute(
            insert(contacts).values(
                id=1, organization_id=1, name="Sam", email="s@x.example", job_title="x"
            )
        )
        for number, row in enumerate(rows, start=1):
            db.execute(
                insert(tickets).values(
                    id=number,
                    subject="x",
                    contact_id=1,
                    rating_token=str(number),
                    **row,
                )
            )
    return engine


def ticket(age_hours, replied=None, solved=None, priority="urgent"):
    """A ticket created `age_hours` ago; replied and solved are hours after that."""
    created = NOW - timedelta(hours=age_hours)
    return {
        "priority": priority,
        "status": "solved" if solved is not None else "open" if replied else "new",
        "created_at": created,
        "first_replied_at": None if replied is None else created + timedelta(hours=replied),
        "solved_at": None if solved is None else created + timedelta(hours=solved),
    }


def test_weeks_medians_breaches_and_satisfaction(tmp_path):
    engine = database(
        tmp_path,
        ticket(24 * 15, replied=0.5, solved=3),  # Tue 3 March, on time
        ticket(24 * 15, replied=2, solved=9),  # late on both
        ticket(2),  # today: reply overdue, solve not yet due
        ticket(0.5),  # today: nothing due yet
    )
    with engine.connect() as db:
        db.execute(insert(ratings).values(ticket_id=1, score=5, created_at=NOW))
        db.execute(insert(ratings).values(ticket_id=2, score=2, created_at=NOW))
        result = summarise(db, NOW)

    assert [(w["week"], w["created"], w["solved"]) for w in result["weeks"]] == [
        ("2026-03-02", 2, 2),
        ("2026-03-09", 0, 0),
        ("2026-03-16", 2, 0),
    ]
    assert [w["satisfaction"] for w in result["weeks"]] == [None, None, 3.5]
    urgent = result["priorities"][0]
    assert urgent["priority"] == "urgent"
    assert urgent["median_reply_hours"] == 1.25
    assert urgent["median_solve_hours"] == 6
    assert (urgent["reply_breaches"], urgent["solve_breaches"]) == (2, 1)
    assert result["totals"] == {
        "open": 2,
        "overdue": 1,
        "median_reply_hours": 1.25,
        "satisfaction": 3.5,
        "ratings": 2,
    }


def test_empty_database(tmp_path):
    with database(tmp_path).connect() as db:
        result = summarise(db, NOW)
    assert result["weeks"] == []
    assert result["totals"]["satisfaction"] is None
    assert result["priorities"][0]["median_reply_hours"] is None


def test_figures_match_the_sample_tickets(client):
    result = client.get("/api/dashboard").json()
    rows = client.get("/api/tickets").json()["tickets"]
    assert sum(w["created"] for w in result["weeks"]) == len(rows)
    assert sum(w["solved"] for w in result["weeks"]) == sum(1 for t in rows if t["solved_at"])
    assert result["totals"]["open"] == sum(1 for t in rows if t["status"] != "solved")
