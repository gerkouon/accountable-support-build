"""The lists that filters and forms choose from."""

from fastapi import APIRouter
from sqlalchemy import select

from support.db import PRIORITIES, STATUSES, contacts, organizations, team_members
from support.deps import Db

router = APIRouter()


@router.get("/options")
def get_options(db: Db):
    by_organization: dict[int, list] = {}
    for contact in db.execute(select(contacts).order_by(contacts.c.name)):
        by_organization.setdefault(contact.organization_id, []).append(
            {"id": contact.id, "name": contact.name}
        )
    return {
        "organizations": [
            {"id": org.id, "name": org.name, "contacts": by_organization.get(org.id, [])}
            for org in db.execute(select(organizations).order_by(organizations.c.name))
        ],
        "team": [
            {"id": member.id, "name": member.name}
            for member in db.execute(select(team_members).order_by(team_members.c.name))
        ],
        "priorities": list(PRIORITIES),
        "statuses": list(STATUSES),
    }
