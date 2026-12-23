"""The knowledge base: help articles, and the links between them and tickets."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from support.db import articles, contacts, organizations, ticket_articles, tickets
from support.deps import Db

router = APIRouter()

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Article(BaseModel):
    title: Text
    category: Text
    body: Text


def _article(db: Connection, article_id: int) -> dict:
    row = db.execute(select(articles).where(articles.c.id == article_id)).mappings().first()
    if not row:
        raise HTTPException(404, "Article not found")
    return dict(row)


def _require_ticket(db: Connection, number: int) -> None:
    if not db.scalar(select(tickets.c.id).where(tickets.c.id == number)):
        raise HTTPException(404, "Ticket not found")


def _summaries():
    """Every article with how many tickets link to it, by title."""
    linked = (
        select(func.count())
        .where(ticket_articles.c.article_id == articles.c.id)
        .scalar_subquery()
    )
    return select(articles, linked.label("ticket_count")).order_by(
        func.lower(articles.c.title), articles.c.id
    )


@router.get("/articles")
def list_articles(db: Db, q: str = "", category: str = ""):
    """Every word of the search has to be in the title, category or body."""
    query = _summaries()
    for word in q.split():
        query = query.where(
            or_(
                *(
                    column.icontains(word, autoescape=True)
                    for column in (articles.c.title, articles.c.category, articles.c.body)
                )
            )
        )
    if category:
        query = query.where(articles.c.category == category)
    return {
        "articles": [dict(row) for row in db.execute(query).mappings()],
        "total": db.scalar(select(func.count()).select_from(articles)),
        "categories": list(
            db.scalars(
                select(articles.c.category).distinct().order_by(articles.c.category)
            )
        ),
    }


@router.get("/articles/{article_id}")
def get_article(article_id: int, db: Db):
    """An article and the tickets linked to it, newest first."""
    query = (
        select(
            tickets.c.id.label("number"),
            tickets.c.subject,
            tickets.c.status,
            organizations.c.name.label("organization_name"),
        )
        .select_from(ticket_articles.join(tickets).join(contacts).join(organizations))
        .where(ticket_articles.c.article_id == article_id)
        .order_by(tickets.c.created_at.desc(), tickets.c.id.desc())
    )
    return _article(db, article_id) | {
        "tickets": [dict(row) for row in db.execute(query).mappings()]
    }


@router.post("/articles", status_code=201)
def add_article(new: Article, db: Db):
    now = datetime.now(UTC)
    added = db.scalar(
        insert(articles)
        .values(**new.model_dump(), created_at=now, updated_at=now)
        .returning(articles.c.id)
    )
    db.commit()
    return _article(db, added)


@router.put("/articles/{article_id}")
def change_article(article_id: int, changed: Article, db: Db):
    _article(db, article_id)
    db.execute(
        update(articles)
        .where(articles.c.id == article_id)
        .values(**changed.model_dump(), updated_at=datetime.now(UTC))
    )
    db.commit()
    return _article(db, article_id)


def _linked(db: Connection, number: int) -> list[dict]:
    query = _summaries().where(
        articles.c.id.in_(
            select(ticket_articles.c.article_id).where(
                ticket_articles.c.ticket_id == number
            )
        )
    )
    return [dict(row) for row in db.execute(query).mappings()]


@router.get("/tickets/{number}/articles")
def linked_articles(number: int, db: Db):
    _require_ticket(db, number)
    return _linked(db, number)


def _link(number: int, article_id: int):
    return (ticket_articles.c.ticket_id == number) & (
        ticket_articles.c.article_id == article_id
    )


# Linking and unlinking answer with the ticket's articles as they now are.
@router.put("/tickets/{number}/articles/{article_id}")
def link_article(number: int, article_id: int, db: Db):
    """Linking an article that is already linked changes nothing."""
    _require_ticket(db, number)
    _article(db, article_id)
    if not db.execute(select(ticket_articles).where(_link(number, article_id))).first():
        db.execute(
            insert(ticket_articles).values(ticket_id=number, article_id=article_id)
        )
        db.commit()
    return _linked(db, number)


@router.delete("/tickets/{number}/articles/{article_id}")
def unlink_article(number: int, article_id: int, db: Db):
    db.execute(delete(ticket_articles).where(_link(number, article_id)))
    db.commit()
    return _linked(db, number)
