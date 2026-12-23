"""The customer's satisfaction page: one rating for each solved ticket."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import Connection, select
from sqlalchemy.dialects.sqlite import insert

from support.db import contacts, ratings, tickets
from support.deps import Db

router = APIRouter()


class NewRating(BaseModel):
    score: Annotated[int, Field(ge=1, le=5, strict=True)]
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] = ""


def _page(db: Connection, token: str) -> dict:
    """What the customer sees. It leaves out everything meant for the team."""
    row = (
        db.execute(
            select(
                tickets.c.id.label("number"),
                tickets.c.subject,
                tickets.c.status,
                contacts.c.name.label("contact_name"),
                ratings.c.score,
                ratings.c.comment,
            )
            .select_from(tickets.join(contacts).outerjoin(ratings))
            .where(tickets.c.rating_token == token)
        )
        .mappings()
        .one_or_none()
    )
    if row is None:
        raise HTTPException(404, "Unknown rating link")
    page = dict(row)
    page["solved"] = page.pop("status") == "solved"
    return page


@router.get("/rate/{token}")
def get_rating_page(token: str, db: Db):
    return _page(db, token)


@router.post("/rate/{token}", status_code=201)
def rate(token: str, new: NewRating, db: Db):
    page = _page(db, token)
    if not page["solved"]:
        raise HTTPException(409, "This ticket is not solved yet")
    # Does nothing if the ticket already has a rating, even one sent a moment ago.
    result = db.execute(
        insert(ratings)
        .values(
            ticket_id=page["number"],
            score=new.score,
            comment=new.comment or None,
            created_at=datetime.now(UTC),
        )
        .on_conflict_do_nothing()
    )
    if not result.rowcount:
        raise HTTPException(409, "This ticket has already been rated")
    db.commit()
    return _page(db, token)
