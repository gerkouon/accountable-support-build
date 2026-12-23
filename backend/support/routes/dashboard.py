"""The figures behind the dashboard's charts, worked out from the tickets."""

from collections import Counter
from datetime import UTC, date, datetime, timedelta
from statistics import mean, median

from fastapi import APIRouter
from sqlalchemy import Connection, select

from support.db import PRIORITIES, ratings, tickets
from support.deps import Db
from support.sla_targets import REPLY_TARGETS, SOLVE_TARGETS

router = APIRouter()

HOUR = timedelta(hours=1)


def _week(at: datetime) -> date:
    """The Monday of the week (UTC) that a time falls in."""
    day = at.astimezone(UTC).date()
    return day - timedelta(days=day.weekday())


def _weeks(first: date, last: date) -> list[date]:
    return [first + timedelta(weeks=n) for n in range((last - first).days // 7 + 1)]


def _median_hours(durations: list[timedelta]) -> float | None:
    return median(d / HOUR for d in durations) if durations else None


def _average(scores: list[int]) -> float | None:
    return round(mean(scores), 2) if scores else None


def summarise(db: Connection, now: datetime) -> dict:
    rows = db.execute(select(tickets)).all()
    rated = db.execute(select(ratings)).all()

    created = Counter(_week(t.created_at) for t in rows)
    solved = Counter(_week(t.solved_at) for t in rows if t.solved_at)
    scores: dict[date, list[int]] = {}
    for rating in rated:
        scores.setdefault(_week(rating.created_at), []).append(rating.score)
    weeks = _weeks(min(created), _week(now)) if rows else []

    reply_times: dict[str, list[timedelta]] = {p: [] for p in PRIORITIES}
    solve_times: dict[str, list[timedelta]] = {p: [] for p in PRIORITIES}
    reply_breaches: Counter[str] = Counter()
    solve_breaches: Counter[str] = Counter()
    open_tickets = overdue = 0
    for ticket in rows:
        priority = ticket.priority
        if ticket.first_replied_at:
            reply_times[priority].append(ticket.first_replied_at - ticket.created_at)
        if ticket.solved_at:
            solve_times[priority].append(ticket.solved_at - ticket.created_at)
        # A target is breached when it was met late, or is still unmet and past due.
        replied = ticket.first_replied_at or ticket.solved_at
        late_reply = (replied or now) - ticket.created_at > REPLY_TARGETS[priority]
        late_solve = (ticket.solved_at or now) - ticket.created_at > SOLVE_TARGETS[priority]
        reply_breaches[priority] += late_reply
        solve_breaches[priority] += late_solve
        if ticket.status != "solved":
            open_tickets += 1
            overdue += late_solve or (late_reply and not ticket.first_replied_at)

    return {
        "totals": {
            "open": open_tickets,
            "overdue": overdue,
            "median_reply_hours": _median_hours(sum(reply_times.values(), [])),
            "satisfaction": _average([r.score for r in rated]),
            "ratings": len(rated),
        },
        "weeks": [
            {
                "week": week.isoformat(),
                "created": created[week],
                "solved": solved[week],
                "satisfaction": _average(scores.get(week, [])),
                "ratings": len(scores.get(week, [])),
            }
            for week in weeks
        ],
        "priorities": [
            {
                "priority": p,
                "median_reply_hours": _median_hours(reply_times[p]),
                "median_solve_hours": _median_hours(solve_times[p]),
                "reply_target_hours": REPLY_TARGETS[p] / HOUR,
                "solve_target_hours": SOLVE_TARGETS[p] / HOUR,
                "reply_breaches": reply_breaches[p],
                "solve_breaches": solve_breaches[p],
            }
            # Most urgent first.
            for p in reversed(PRIORITIES)
        ],
    }


@router.get("/dashboard")
def get_dashboard(db: Db):
    return summarise(db, datetime.now(UTC))
