from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection, Engine, func, select

from accountable import db, rules, timeline
from accountable.deps import get_engine, get_today
from accountable.schemas.activities import Timeline
from accountable.schemas.common import field_errors, not_found
from accountable.schemas.contacts import Contact, ContactCreate, ContactDeletePreview, ContactRow, ContactUpdate
from accountable.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _plural(n: int, one: str, many: str) -> str:
    return f"{n} {one if n == 1 else many}"


def _rows(conn: Connection, contact_id: int | None = None) -> list[dict]:
    query = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    if contact_id is not None:
        query = query.where(contacts.c.id == contact_id)
    latest = timeline.last_activity_by_contact(conn, contact_id)
    return [
        {**row._asdict(), "last_activity": latest.get(row.id)}
        for row in conn.execute(query.order_by(contacts.c.name, contacts.c.id))
    ]


def _exists(conn: Connection, contact_id: int) -> str:
    name = conn.execute(select(contacts.c.name).where(contacts.c.id == contact_id)).scalar_one_or_none()
    if name is None:
        raise not_found("contact")
    return name


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if not found:
        raise field_errors({"organization_id": "That organization no longer exists. Choose another."})


@router.get("", response_model=list[ContactRow])
def list_contacts(engine: Engine = Depends(get_engine)):
    with db.read(engine) as conn:
        return _rows(conn)


@router.post("", response_model=ContactRow, status_code=201)
def create_contact(body: ContactCreate, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        _check_organization(conn, body.organization_id)
        new_id = conn.execute(contacts.insert().values(**body.model_dump())).inserted_primary_key[0]
        return _rows(conn, new_id)[0]


@router.get("/{contact_id}", response_model=Contact)
def get_contact(contact_id: int, engine: Engine = Depends(get_engine), today: date = Depends(get_today)):
    with db.read(engine) as conn:
        rows = _rows(conn, contact_id)
        if not rows:
            raise not_found("contact")
        their_deals = conn.execute(
            select(deals, organizations.c.name.label("organization_name"))
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .where(deals.c.main_contact_id == contact_id)
            .order_by(deals.c.close_date.desc(), deals.c.id)
        )
        return {
            **rows[0],
            "deals": [
                {
                    "id": d.id,
                    "name": d.name,
                    "stage": d.stage,
                    "value": d.value_cents,
                    "close_date": d.close_date.isoformat(),
                    "late": rules.is_late(d.stage, d.close_date, today),
                    "organization_name": d.organization_name,
                }
                for d in their_deals
            ],
        }


@router.patch("/{contact_id}", response_model=ContactRow)
def update_contact(contact_id: int, body: ContactUpdate, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        _exists(conn, contact_id)
        values = body.model_dump(exclude_unset=True)
        if "organization_id" in values:
            _check_organization(conn, values["organization_id"])
        if values:
            conn.execute(contacts.update().where(contacts.c.id == contact_id).values(**values))
        return _rows(conn, contact_id)[0]


def _counts(conn: Connection, contact_id: int) -> tuple[int, int]:
    deal_count = conn.execute(select(func.count()).where(deals.c.main_contact_id == contact_id)).scalar_one()
    activity_count = conn.execute(select(func.count()).where(activities.c.contact_id == contact_id)).scalar_one()
    return deal_count, activity_count


@router.get("/{contact_id}/delete-preview", response_model=ContactDeletePreview)
def delete_preview(contact_id: int, engine: Engine = Depends(get_engine)):
    with db.read(engine) as conn:
        name = _exists(conn, contact_id)
        deal_count, activity_count = _counts(conn, contact_id)
    parts = []
    if deal_count:
        parts.append(f"Their {_plural(deal_count, 'deal', 'deals')} will stay, with no main contact")
    if activity_count:
        parts.append(f"their {_plural(activity_count, 'activity', 'activities')} will be deleted")
    middle = (", and ".join(parts) + ". ") if parts else ""
    middle = middle[:1].upper() + middle[1:]
    return {
        "name": name,
        "deal_count": deal_count,
        "activity_count": activity_count,
        "message": f"Delete {name}? {middle}This can't be undone.",
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, engine: Engine = Depends(get_engine)):
    # Their deals stay with no main contact (SET NULL). Activities logged on the contact go
    # (CASCADE). Activities logged on their deals belong to the deals, so they stay (D3).
    with db.write(engine) as conn:
        _exists(conn, contact_id)
        conn.execute(contacts.delete().where(contacts.c.id == contact_id))


@router.get("/{contact_id}/timeline", response_model=Timeline)
def contact_timeline(
    contact_id: int,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    engine: Engine = Depends(get_engine),
):
    with db.read(engine) as conn:
        _exists(conn, contact_id)
        return timeline.page(timeline.contact_timeline(conn, contact_id), limit, offset)
