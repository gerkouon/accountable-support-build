"""Fills the database with sample data dated relative to now.

`npm run seed` runs this to reset the database, after asking.
"""

import random
import sys
from datetime import UTC, datetime, timedelta

from sqlalchemy import Engine, func, insert, select

from support.db import (
    FIRST_TICKET_NUMBER,
    PRIORITIES,
    articles,
    contacts,
    database_path,
    entries,
    make_engine,
    metadata,
    organizations,
    ratings,
    team_members,
    ticket_articles,
    tickets,
)
from support.sample_data import ARTICLES, CUSTOMERS, RATING_COMMENTS, TEAM, TOPICS
from support.sla_targets import REPLY_TARGETS, SOLVE_TARGETS

HISTORY = timedelta(days=90)
PRIORITY_MIX = [25, 45, 22, 8]  # low, normal, high, urgent
SOLVED = 105
# Unsolved tickets as (status, where the running SLA clock stands, how many).
UNSOLVED = [
    ("new", "ok", 7),
    ("new", "close", 3),
    ("new", "breached", 2),
    ("open", "ok", 14),
    ("open", "close", 5),
    ("open", "breached", 5),
    ("waiting", "ok", 6),
    ("waiting", "close", 2),
    ("waiting", "breached", 1),
]
# The share of the target that has passed.
CLOCK = {"ok": (0.1, 0.55), "close": (0.8, 0.93), "breached": (1.1, 1.8)}


def _plan_tickets(rng: random.Random, now: datetime) -> list[dict]:
    """Decides each ticket's priority, status and times."""
    plans = []
    for _ in range(SOLVED):
        priority = rng.choices(PRIORITIES, PRIORITY_MIX)[0]
        reply_share = rng.uniform(1.1, 2) if rng.random() < 0.1 else rng.uniform(0.1, 0.9)
        solve_share = rng.uniform(1.1, 1.8) if rng.random() < 0.12 else rng.uniform(0.3, 0.9)
        to_reply = REPLY_TARGETS[priority] * reply_share
        to_solve = max(SOLVE_TARGETS[priority] * solve_share, to_reply * 1.3)
        age = to_solve + (HISTORY - to_solve) * rng.random()
        created = now - age
        plans.append(
            dict(
                priority=priority,
                status="solved",
                created_at=created,
                first_replied_at=created + to_reply,
                solved_at=created + to_solve,
            )
        )
    for status, clock, count in UNSOLVED:
        for _ in range(count):
            priority = rng.choices(PRIORITIES, PRIORITY_MIX)[0]
            # A new ticket is waiting for its first reply, the others to be solved.
            targets = REPLY_TARGETS if status == "new" else SOLVE_TARGETS
            age = targets[priority] * rng.uniform(*CLOCK[clock])
            created = now - age
            first_reply = None
            if status != "new":
                first_reply = created + min(
                    REPLY_TARGETS[priority] * rng.uniform(0.1, 0.9), age * 0.6
                )
            plans.append(
                dict(
                    priority=priority,
                    status=status,
                    created_at=created,
                    first_replied_at=first_reply,
                    solved_at=None,
                )
            )
    return sorted(plans, key=lambda plan: plan["created_at"])


def _history(rng, now, plan, topic, assignee_id, assignee_name) -> list[dict]:
    """The conversation and changes that lead a ticket to its current state."""
    created = plan["created_at"]
    rows: list[dict] = []

    def add(kind, at, body=None, old=None, new=None, author=None):
        rows.append(
            dict(
                kind=kind,
                created_at=at,
                body=body,
                old_value=old,
                new_value=new,
                author_id=author,
            )
        )

    add("customer", created, topic["message"])
    replied = plan["first_replied_at"]
    if assignee_id:
        first_step = (replied or now) - created
        add("assignee", created + first_step * 0.2, new=assignee_name)
        if plan["status"] != "new" or rng.random() < 0.3:
            add("note", created + first_step * 0.5, topic["note"], author=assignee_id)
    if replied is None:
        return rows

    add("reply", replied, topic["reply"], author=assignee_id)
    add("status", replied, old="new", new="open")
    end = plan["solved_at"] or now
    step = (end - replied) / 4
    if plan["status"] == "waiting":
        add("status", replied + step, old="open", new="waiting")
    if plan["status"] == "solved":
        if rng.random() < 0.5:
            add("status", replied + step, old="open", new="waiting")
            add("customer", replied + step * 2, topic["answer"])
            add("status", replied + step * 2, old="waiting", new="open")
        add("reply", end, topic["fix"], author=assignee_id)
        add("status", end, old="open", new="solved")
    return rows


def seed(engine: Engine, now: datetime | None = None) -> None:
    """Writes the sample data into empty tables."""
    now = now or datetime.now(UTC)
    rng = random.Random(2026)

    with engine.begin() as db:
        contact_ids: list[int] = []
        for org_id, (org, industry, name, job_title) in enumerate(CUSTOMERS, start=1):
            db.execute(insert(organizations).values(id=org_id, name=org, industry=industry))
            domain = "".join(c for c in org.lower() if c.isalnum()) + ".example"
            email = f"{name.split()[0].lower()}@{domain}".replace("á", "a")
            result = db.execute(
                insert(contacts).values(
                    organization_id=org_id, name=name, email=email, job_title=job_title
                )
            )
            contact_ids.extend(result.inserted_primary_key or ())

        db.execute(insert(team_members), [{"id": i, "name": n} for i, n in enumerate(TEAM, 1)])

        article_ids = {}
        for article_id, (key, title, category, body) in enumerate(ARTICLES, start=1):
            written = now - HISTORY - timedelta(days=rng.randint(1, 60))
            db.execute(
                insert(articles).values(
                    id=article_id,
                    title=title,
                    category=category,
                    body=body,
                    created_at=written,
                    updated_at=written,
                )
            )
            article_ids[key] = article_id

        # Deal the topics and customers like cards, so each gets a fair share.
        topics: list[dict] = []
        customers: list[int] = []
        for number, plan in enumerate(_plan_tickets(rng, now), start=FIRST_TICKET_NUMBER):
            topics = topics or rng.sample(TOPICS, len(TOPICS))
            customers = customers or rng.sample(contact_ids, len(contact_ids))
            topic = topics.pop()
            unassigned = plan["status"] == "new" and rng.random() < 0.5
            assignee_id = None if unassigned else rng.randint(1, len(TEAM))
            assignee_name = TEAM[assignee_id - 1] if assignee_id else None

            db.execute(
                insert(tickets).values(
                    id=number,
                    subject=topic["subject"],
                    contact_id=customers.pop(),
                    assignee_id=assignee_id,
                    rating_token=f"{rng.getrandbits(128):032x}",
                    **plan,
                )
            )
            history = _history(rng, now, plan, topic, assignee_id, assignee_name)
            db.execute(insert(entries), [{"ticket_id": number, **row} for row in history])

            if topic["article"] and rng.random() < 0.6:
                db.execute(
                    insert(ticket_articles).values(
                        ticket_id=number, article_id=article_ids[topic["article"]]
                    )
                )
            if plan["status"] == "solved" and rng.random() < 0.8:
                late = plan["solved_at"] - plan["created_at"] > SOLVE_TARGETS[plan["priority"]]
                weights = [15, 25, 30, 20, 10] if late else [2, 4, 9, 35, 50]
                score = rng.choices([1, 2, 3, 4, 5], weights)[0]
                comment = rng.choice(RATING_COMMENTS[score]) if rng.random() < 0.6 else None
                rated = min(plan["solved_at"] + timedelta(hours=rng.uniform(1, 30)), now)
                db.execute(
                    insert(ratings).values(
                        ticket_id=number, score=score, comment=comment, created_at=rated
                    )
                )


def seed_if_empty(engine: Engine) -> None:
    metadata.create_all(engine)
    with engine.connect() as db:
        empty = not db.scalar(select(func.count()).select_from(organizations))
    if empty:
        seed(engine)


def reset(engine: Engine) -> None:
    metadata.drop_all(engine)
    metadata.create_all(engine)
    seed(engine)


def main() -> None:
    if "--yes" not in sys.argv:
        print(f"This replaces everything in {database_path()} with the sample data.")
        try:
            answer = input("Continue? (y/N) ")
        except EOFError:
            answer = ""
        if answer.strip().lower() not in ("y", "yes"):
            print("Nothing changed.")
            return
    engine = make_engine()
    reset(engine)
    engine.dispose()
    print("The database now holds the sample data.")


if __name__ == "__main__":
    main()
