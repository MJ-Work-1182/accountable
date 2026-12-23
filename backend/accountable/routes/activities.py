from fastapi import APIRouter, Depends
from sqlalchemy import Connection, Engine, select

from accountable import db
from accountable.deps import get_engine
from accountable.schemas.activities import Activity, ActivityCreate, ActivityUpdate
from accountable.schemas.common import field_errors, not_found, to_utc
from accountable.tables import activities, contacts, deals

router = APIRouter(prefix="/activities", tags=["activities"])


def _row(conn: Connection, activity_id: int):
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("activity")
    return row


@router.post("", response_model=Activity, status_code=201)
def create_activity(body: ActivityCreate, engine: Engine = Depends(get_engine)):
    """An activity relates to one contact or one deal, never both."""
    if (body.contact_id is None) == (body.deal_id is None):
        raise field_errors({"contact_id": "Log the activity on one contact or one deal."})
    values = body.model_dump()
    values["occurred_at"] = to_utc(body.occurred_at)
    with db.write(engine) as conn:
        if body.contact_id is not None and not conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first():
            raise not_found("contact")
        if body.deal_id is not None and not conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first():
            raise not_found("deal")
        new_id = conn.execute(activities.insert().values(**values)).inserted_primary_key[0]
        return _row(conn, new_id)._asdict()


@router.patch("/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, body: ActivityUpdate, engine: Engine = Depends(get_engine)):
    """Edits, including ticking a follow-up done. The contact or deal can't change."""
    values = body.model_dump(exclude_unset=True)
    if "occurred_at" in values:
        values["occurred_at"] = to_utc(values["occurred_at"])
    with db.write(engine) as conn:
        _row(conn, activity_id)
        if values:
            conn.execute(activities.update().where(activities.c.id == activity_id).values(**values))
        return _row(conn, activity_id)._asdict()


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        _row(conn, activity_id)
        conn.execute(activities.delete().where(activities.c.id == activity_id))
