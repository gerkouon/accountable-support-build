"""The ticket list and adding a ticket."""

import secrets
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, StringConstraints
from sqlalchemy import ColumnElement, case, func, insert, or_, select

from support.db import (
    FIRST_TICKET_NUMBER,
    PRIORITIES,
    STATUSES,
    contacts,
    entries,
    organizations,
    ratings,
    team_members,
    tickets,
)
from support.deps import Db
from support.sla_targets import with_sla

router = APIRouter()

Priority = Literal["low", "normal", "high", "urgent"]
Status = Literal["new", "open", "waiting", "solved"]
SortColumn = Literal[
    "number", "subject", "customer", "priority", "status", "assignee", "created", "rating"
]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


def _rank(column, codes: tuple[str, ...]):
    return case({code: rank for rank, code in enumerate(codes)}, value=column)


SORT_BY: dict[str, list[ColumnElement]] = {
    "number": [tickets.c.id],
    "subject": [func.lower(tickets.c.subject)],
    "customer": [func.lower(organizations.c.name), func.lower(contacts.c.name)],
    "priority": [_rank(tickets.c.priority, PRIORITIES)],
    "status": [_rank(tickets.c.status, STATUSES)],
    "assignee": [func.lower(team_members.c.name)],
    "created": [tickets.c.created_at],
    "rating": [ratings.c.score],
}


def ticket_rows():
    """Each ticket with its customer and assignee. Later features can add columns."""
    return select(
        tickets.c.id.label("number"),
        tickets.c.subject,
        tickets.c.priority,
        tickets.c.status,
        tickets.c.created_at,
        tickets.c.first_replied_at,
        tickets.c.solved_at,
        contacts.c.id.label("contact_id"),
        contacts.c.name.label("contact_name"),
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
        team_members.c.id.label("assignee_id"),
        team_members.c.name.label("assignee_name"),
        ratings.c.score.label("rating_score"),
        ratings.c.comment.label("rating_comment"),
        # Only a solved ticket has a satisfaction page to link to.
        case((tickets.c.status == "solved", tickets.c.rating_token)).label("rating_token"),
    ).select_from(
        tickets.join(contacts)
        .join(organizations)
        .outerjoin(team_members, tickets.c.assignee_id == team_members.c.id)
        .outerjoin(ratings, ratings.c.ticket_id == tickets.c.id)
    )


@router.get("/tickets")
def list_tickets(
    db: Db,
    q: str = "",
    status: Status | None = None,
    priority: Priority | None = None,
    organization: int | None = None,
    assignee: Annotated[str | None, Query(pattern=r"^(none|\d+)$")] = None,
    sla: Literal["breached"] | None = None,
    sort: SortColumn = "created",
    order: Literal["asc", "desc"] = "desc",
):
    query = ticket_rows()
    if text := q.strip():
        query = query.where(
            or_(
                *(
                    column.icontains(text, autoescape=True)
                    for column in (
                        tickets.c.subject,
                        contacts.c.name,
                        organizations.c.name,
                    )
                )
            )
        )
    if status:
        query = query.where(tickets.c.status == status)
    if priority:
        query = query.where(tickets.c.priority == priority)
    if organization is not None:
        query = query.where(organizations.c.id == organization)
    if assignee == "none":
        query = query.where(tickets.c.assignee_id.is_(None))
    elif assignee:
        query = query.where(tickets.c.assignee_id == int(assignee))

    columns = [c.desc() if order == "desc" else c.asc() for c in SORT_BY[sort]]
    if sort == "rating":
        # Tickets with no rating go last in both directions.
        columns = [column.nulls_last() for column in columns]
    query = query.order_by(*columns, tickets.c.id.desc())

    now = datetime.now(UTC)
    rows = [with_sla(row, now) for row in db.execute(query).mappings()]
    if sla == "breached":
        rows = [row for row in rows if row["breached"]]

    return {
        "tickets": rows,
        "total": db.scalar(select(func.count()).select_from(tickets)),
    }


class NewTicket(BaseModel):
    subject: Text
    contact_id: int
    priority: Priority = "normal"
    assignee_id: int | None = None
    message: Text  # what the customer said, which starts the conversation


@router.post("/tickets", status_code=201)
def add_ticket(new: NewTicket, db: Db):
    if not db.scalar(select(contacts.c.id).where(contacts.c.id == new.contact_id)):
        raise HTTPException(422, "Unknown customer contact")
    if new.assignee_id is not None and not db.scalar(
        select(team_members.c.id).where(team_members.c.id == new.assignee_id)
    ):
        raise HTTPException(422, "Unknown assignee")

    now = datetime.now(UTC)
    last = db.scalar(select(func.max(tickets.c.id)))
    number = FIRST_TICKET_NUMBER if last is None else last + 1
    db.execute(
        insert(tickets).values(
            id=number,
            subject=new.subject,
            contact_id=new.contact_id,
            priority=new.priority,
            status="new",
            assignee_id=new.assignee_id,
            created_at=now,
            rating_token=secrets.token_urlsafe(16),
        )
    )
    db.execute(
        insert(entries).values(
            ticket_id=number, kind="customer", body=new.message, created_at=now
        )
    )
    db.commit()
    row = db.execute(ticket_rows().where(tickets.c.id == number)).mappings().one()
    return with_sla(row, now)
