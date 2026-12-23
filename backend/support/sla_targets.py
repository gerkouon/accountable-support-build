"""First reply and solve targets by priority, in calendar hours (docs/intent.md)."""

from datetime import timedelta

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
