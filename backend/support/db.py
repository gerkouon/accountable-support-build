"""Database schema and connection. The whole schema for all six features lives here."""

import os
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
    create_engine,
    event,
)

ROOT = Path(__file__).resolve().parents[2]
FIRST_TICKET_NUMBER = 1001

# Stored as short codes, listed in the order they sort.
PRIORITIES = ("low", "normal", "high", "urgent")
STATUSES = ("new", "open", "waiting", "solved")
# "customer", "reply" and "note" have a body. The other three record a change.
ENTRY_KINDS = ("customer", "reply", "note", "status", "priority", "assignee")


class UTCDateTime(TypeDecorator):
    """Stores UTC without a zone (SQLite has none) and reads it back as aware UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        if value is None:
            return None
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect):
        return None if value is None else value.replace(tzinfo=UTC)


def _one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    allowed = ", ".join(f"'{value}'" for value in values)
    return CheckConstraint(f"{column} IN ({allowed})")


metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("email", String, nullable=False),
    Column("job_title", String, nullable=False),
)

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
)

tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),  # the ticket number
    Column("subject", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", ForeignKey("team_members.id")),
    Column("created_at", UTCDateTime, nullable=False),
    Column("first_replied_at", UTCDateTime),
    Column("solved_at", UTCDateTime),
    # The unguessable part of the satisfaction page's link.
    Column("rating_token", String, nullable=False, unique=True),
    _one_of("priority", PRIORITIES),
    _one_of("status", STATUSES),
)

# The conversation and history of a ticket, oldest first by created_at then id.
entries = Table(
    "entries",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("kind", String, nullable=False),
    Column("author_id", ForeignKey("team_members.id")),  # replies and notes only
    Column("body", Text),
    # For changes: status or priority codes, or the assignee's name. NULL = nobody.
    Column("old_value", String),
    Column("new_value", String),
    Column("created_at", UTCDateTime, nullable=False),
    _one_of("kind", ENTRY_KINDS),
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", UTCDateTime, nullable=False),
    Column("updated_at", UTCDateTime, nullable=False),
)

ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("article_id", ForeignKey("articles.id"), primary_key=True),
)

ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("score", Integer, nullable=False),
    Column("comment", Text),
    Column("created_at", UTCDateTime, nullable=False),
    CheckConstraint("score BETWEEN 1 AND 5"),
)


def database_path() -> Path:
    configured = os.environ.get("SUPPORT_DB")
    return Path(configured).resolve() if configured else ROOT / "data" / "support.db"


def make_engine(path: Path | None = None) -> Engine:
    path = path or database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _enforce_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")

    return engine
