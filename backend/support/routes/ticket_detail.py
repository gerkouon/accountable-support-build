"""One ticket: its conversation, adding to it, and changing its details."""

from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, model_validator
from sqlalchemy import Connection, insert, select, update

from support.db import contacts, entries, team_members, tickets
from support.deps import Db
from support.routes.tickets import Priority, Status, Text, ticket_rows
from support.sla_targets import with_sla

router = APIRouter()


def ticket_detail(db: Connection, number: int) -> dict:
    """The ticket and its history, oldest first. 404 if there is no such ticket."""
    query = ticket_rows().add_columns(
        contacts.c.email.label("contact_email"),
        contacts.c.job_title.label("contact_job_title"),
    )
    ticket = db.execute(query.where(tickets.c.id == number)).mappings().one_or_none()
    if ticket is None:
        raise HTTPException(404, "No such ticket")
    history = db.execute(
        select(
            entries.c.id,
            entries.c.kind,
            entries.c.body,
            entries.c.old_value,
            entries.c.new_value,
            entries.c.created_at,
            team_members.c.name.label("author_name"),
        )
        .select_from(entries.outerjoin(team_members))
        .where(entries.c.ticket_id == number)
        .order_by(entries.c.created_at, entries.c.id)
    ).mappings()
    return {**with_sla(ticket, datetime.now(UTC)), "entries": [dict(entry) for entry in history]}


def _add_entry(db: Connection, number: int, kind: str, at: datetime, **values) -> None:
    db.execute(insert(entries).values(ticket_id=number, kind=kind, created_at=at, **values))


def _set_status(db: Connection, ticket: dict, status: str, at: datetime) -> None:
    if status == ticket["status"]:
        return
    solved_at = at if status == "solved" else None
    db.execute(
        update(tickets)
        .where(tickets.c.id == ticket["number"])
        .values(status=status, solved_at=solved_at)
    )
    _add_entry(
        db, ticket["number"], "status", at, old_value=ticket["status"], new_value=status
    )


class NewEntry(BaseModel):
    kind: Literal["reply", "note", "customer"]
    body: Text


@router.get("/tickets/{number}")
def get_ticket(number: int, db: Db):
    return ticket_detail(db, number)


@router.post("/tickets/{number}/entries", status_code=201)
def add_entry(number: int, new: NewEntry, db: Db):
    ticket = ticket_detail(db, number)
    # Replies and notes are written as the ticket's assignee.
    author_id = None if new.kind == "customer" else ticket["assignee_id"]
    if new.kind != "customer" and author_id is None:
        raise HTTPException(422, "Assign the ticket first")

    now = datetime.now(UTC)
    _add_entry(db, number, new.kind, now, body=new.body, author_id=author_id)
    if new.kind == "reply":
        if ticket["first_replied_at"] is None:
            db.execute(
                update(tickets).where(tickets.c.id == number).values(first_replied_at=now)
            )
        if ticket["status"] == "new":
            _set_status(db, ticket, "open", now)
    elif new.kind == "customer" and ticket["status"] == "waiting":
        _set_status(db, ticket, "open", now)
    db.commit()
    return ticket_detail(db, number)


class Changes(BaseModel):
    """Only the fields that are sent change. An assignee of null means nobody."""

    status: Status | None = None
    priority: Priority | None = None
    assignee_id: int | None = None

    @model_validator(mode="after")
    def _no_null_codes(self):
        for field in ("status", "priority"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be empty")
        return self


@router.patch("/tickets/{number}")
def change_ticket(number: int, changes: Changes, db: Db):
    ticket = ticket_detail(db, number)
    now = datetime.now(UTC)
    values: dict = {}

    if changes.priority and changes.priority != ticket["priority"]:
        values["priority"] = changes.priority
        _add_entry(
            db,
            number,
            "priority",
            now,
            old_value=ticket["priority"],
            new_value=changes.priority,
        )
    if (
        "assignee_id" in changes.model_fields_set
        and changes.assignee_id != ticket["assignee_id"]
    ):
        name = None
        if changes.assignee_id is not None:
            name = db.scalar(
                select(team_members.c.name).where(team_members.c.id == changes.assignee_id)
            )
            if name is None:
                raise HTTPException(422, "Unknown assignee")
        values["assignee_id"] = changes.assignee_id
        _add_entry(
            db, number, "assignee", now, old_value=ticket["assignee_name"], new_value=name
        )
    if values:
        db.execute(update(tickets).where(tickets.c.id == number).values(**values))
    if changes.status:
        _set_status(db, ticket, changes.status, now)
    db.commit()
    return ticket_detail(db, number)
