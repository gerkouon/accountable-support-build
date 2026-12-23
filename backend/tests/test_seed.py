from datetime import UTC, datetime

import pytest
from sqlalchemy import func, select

from support import seed
from support.db import articles, entries, make_engine, ratings, ticket_articles, tickets
from support.sla_targets import REPLY_TARGETS, SOLVE_TARGETS

NOW = datetime(2026, 3, 1, 12, tzinfo=UTC)


@pytest.fixture
def db(tmp_path):
    engine = make_engine(tmp_path / "support.db")
    seed.metadata.create_all(engine)
    seed.seed(engine, now=NOW)
    with engine.connect() as connection:
        yield connection
    engine.dispose()


def count(db, table, *where):
    return db.scalar(select(func.count()).select_from(table).where(*where))


def test_volume_and_spread(db):
    rows = db.execute(select(tickets)).all()
    assert len(rows) == 150
    assert {row.status for row in rows} == {"new", "open", "waiting", "solved"}
    assert {row.priority for row in rows} == {"low", "normal", "high", "urgent"}
    assert all((NOW - row.created_at).days <= 90 for row in rows)
    assert count(db, articles) == 15
    assert count(db, ticket_articles) > 20
    assert count(db, ratings) > count(db, tickets, tickets.c.status == "solved") / 2
    assert count(db, entries, entries.c.kind == "note") > 20


def test_times_are_in_order(db):
    for row in db.execute(select(tickets)):
        assert row.created_at <= NOW
        if row.first_replied_at:
            assert row.created_at < row.first_replied_at <= NOW
        assert (row.solved_at is not None) == (row.status == "solved")
        if row.solved_at:
            assert row.first_replied_at < row.solved_at <= NOW
    assert count(db, entries, entries.c.created_at > NOW) == 0
    assert count(db, ratings, ratings.c.created_at > NOW) == 0


def test_some_unsolved_tickets_are_close_and_some_breached(db):
    shares = []
    for row in db.execute(select(tickets).where(tickets.c.status != "solved")):
        targets = REPLY_TARGETS if row.status == "new" else SOLVE_TARGETS
        shares.append((NOW - row.created_at) / targets[row.priority])
    assert sum(share > 1 for share in shares) >= 5
    assert sum(0.75 <= share <= 1 for share in shares) >= 5
    assert sum(share < 0.75 for share in shares) >= 15


def test_seed_command_asks_first(tmp_path, monkeypatch, capsys):
    path = tmp_path / "support.db"
    monkeypatch.setenv("SUPPORT_DB", str(path))
    monkeypatch.setattr("sys.argv", ["seed"])
    monkeypatch.setattr("builtins.input", lambda _prompt: "n")
    seed.main()
    assert not path.exists()
    assert "Nothing changed." in capsys.readouterr().out

    monkeypatch.setattr("builtins.input", lambda _prompt: "y")
    seed.main()
    assert path.exists()
