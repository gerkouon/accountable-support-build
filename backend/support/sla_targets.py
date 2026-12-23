"""First reply and solve targets by priority, in calendar hours (docs/intent.md)."""

from collections.abc import Mapping
from datetime import datetime, timedelta
from typing import Any

REPLY_TARGETS = {
    "urgent": timedelta(hours=1),
    "high": timedelta(hours=4),
    "normal": timedelta(hours=8),
    "low": timedelta(days=1),
}

SOLVE_TARGETS = {
    "urgent": timedelta(hours=4),
    "high": timedelta(days=1),
    "normal": timedelta(days=3),
    "low": timedelta(weeks=1),
}

# A target still running is close once this share of it has passed.
CLOSE_SHARE = 0.75


def _target(
    created_at: datetime, target: timedelta, met_at: datetime | None, now: datetime
) -> dict[str, Any]:
    due_at = created_at + target
    if (met_at or now) > due_at:
        state = "breached"
    elif met_at:
        state = "met"
    elif now - created_at >= target * CLOSE_SHARE:
        state = "close"
    else:
        state = "ok"
    return {"due_at": due_at, "met_at": met_at, "state": state}


def with_sla(ticket: Mapping[Any, Any], now: datetime) -> dict[str, Any]:
    """The ticket with where it stands against its two targets, and whether it missed either.

    Needs priority, created_at, first_replied_at and solved_at.
    """
    created, priority = ticket["created_at"], ticket["priority"]
    # Solving a ticket without a reply also stops the reply clock.
    answered = ticket["first_replied_at"] or ticket["solved_at"]
    reply = _target(created, REPLY_TARGETS[priority], answered, now)
    solve = _target(created, SOLVE_TARGETS[priority], ticket["solved_at"], now)
    breached = "breached" in (reply["state"], solve["state"])
    return {**ticket, "reply_sla": reply, "solve_sla": solve, "breached": breached}
