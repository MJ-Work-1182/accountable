from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import Connection, Engine, func, select

from accountable import db, rules
from accountable.deps import get_engine, get_today
from accountable.schemas.common import not_found
from accountable.schemas.organizations import (
    Organization,
    OrganizationCreate,
    OrganizationDeletePreview,
    OrganizationRow,
    OrganizationUpdate,
)
from accountable.tables import contacts, deals, organizations

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _plural(n: int, one: str, many: str) -> str:
    return f"{n} {one if n == 1 else many}"


def _rows(conn: Connection, organization_id: int | None = None) -> list[dict]:
    query = select(organizations)
    contact_counts = select(contacts.c.organization_id, func.count().label("n")).group_by(contacts.c.organization_id)
    open_deals = (
        select(deals.c.organization_id, func.count().label("n"), func.sum(deals.c.value_cents).label("value"))
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
    )
    if organization_id is not None:
        query = query.where(organizations.c.id == organization_id)
        contact_counts = contact_counts.where(contacts.c.organization_id == organization_id)
        open_deals = open_deals.where(deals.c.organization_id == organization_id)
    counts = {r.organization_id: r.n for r in conn.execute(contact_counts)}
    opens = {r.organization_id: (r.n, r.value) for r in conn.execute(open_deals)}
    return [
        {
            **row._asdict(),
            "contact_count": counts.get(row.id, 0),
            "open_deal_count": opens.get(row.id, (0, 0))[0],
            "open_value": opens.get(row.id, (0, 0))[1] or 0,
        }
        for row in conn.execute(query.order_by(organizations.c.name, organizations.c.id))
    ]


def _deal_count(conn: Connection, organization_id: int) -> int:
    return conn.execute(select(func.count()).where(deals.c.organization_id == organization_id)).scalar_one()


def _contact_count(conn: Connection, organization_id: int) -> int:
    return conn.execute(select(func.count()).where(contacts.c.organization_id == organization_id)).scalar_one()


def _get_name(conn: Connection, organization_id: int) -> str:
    name = conn.execute(select(organizations.c.name).where(organizations.c.id == organization_id)).scalar_one_or_none()
    if name is None:
        raise not_found("organization")
    return name


def blocked_message(name: str, deal_count: int) -> str:
    return (
        f"{name} has {_plural(deal_count, 'deal', 'deals')}, so it can't be deleted. "
        "Move them to another organization or delete them first."
    )


@router.get("", response_model=list[OrganizationRow])
def list_organizations(engine: Engine = Depends(get_engine)):
    with db.read(engine) as conn:
        return _rows(conn)


@router.get("/industries", response_model=list[str])
def industries(engine: Engine = Depends(get_engine)):
    """Industries already in use, for the suggestions (F8)."""
    with db.read(engine) as conn:
        rows = conn.execute(select(organizations.c.industry).where(organizations.c.industry.is_not(None)).distinct())
        return sorted({r.industry for r in rows}, key=str.lower)


@router.post("", response_model=OrganizationRow, status_code=201)
def create_organization(body: OrganizationCreate, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        new_id = conn.execute(organizations.insert().values(**body.model_dump())).inserted_primary_key[0]
        return _rows(conn, new_id)[0]


@router.get("/{organization_id}", response_model=Organization)
def get_organization(organization_id: int, engine: Engine = Depends(get_engine), today: date = Depends(get_today)):
    with db.read(engine) as conn:
        rows = _rows(conn, organization_id)
        if not rows:
            raise not_found("organization")
        people = conn.execute(
            select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status, contacts.c.email)
            .where(contacts.c.organization_id == organization_id)
            .order_by(contacts.c.name, contacts.c.id)
        )
        its_deals = conn.execute(
            select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value_cents, deals.c.close_date)
            .where(deals.c.organization_id == organization_id)
            .order_by(deals.c.close_date.desc(), deals.c.id)
        )
        return {
            **rows[0],
            "contacts": [r._asdict() for r in people],
            "deals": [
                {
                    "id": d.id,
                    "name": d.name,
                    "stage": d.stage,
                    "value": d.value_cents,
                    "close_date": d.close_date.isoformat(),
                    "late": rules.is_late(d.stage, d.close_date, today),
                }
                for d in its_deals
            ],
        }


@router.patch("/{organization_id}", response_model=OrganizationRow)
def update_organization(organization_id: int, body: OrganizationUpdate, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        _get_name(conn, organization_id)
        values = body.model_dump(exclude_unset=True)
        if values:
            conn.execute(organizations.update().where(organizations.c.id == organization_id).values(**values))
        return _rows(conn, organization_id)[0]


@router.get("/{organization_id}/delete-preview", response_model=OrganizationDeletePreview)
def delete_preview(organization_id: int, engine: Engine = Depends(get_engine)):
    with db.read(engine) as conn:
        name = _get_name(conn, organization_id)
        deal_count = _deal_count(conn, organization_id)
        contact_count = _contact_count(conn, organization_id)
    if deal_count:
        message = blocked_message(name, deal_count)
    elif contact_count:
        message = (
            f"Delete {name}? Its {_plural(contact_count, 'contact', 'contacts')} will stay, "
            "with no organization. This can't be undone."
        )
    else:
        message = f"Delete {name}? This can't be undone."
    return {
        "name": name,
        "contact_count": contact_count,
        "deal_count": deal_count,
        "can_delete": deal_count == 0,
        "message": message,
    }


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, engine: Engine = Depends(get_engine)):
    with db.write(engine) as conn:
        name = _get_name(conn, organization_id)
        # Checked first, so the message is plain. The RESTRICT key is the backstop.
        deal_count = _deal_count(conn, organization_id)
        if deal_count:
            raise HTTPException(status_code=409, detail=blocked_message(name, deal_count))
        conn.execute(organizations.delete().where(organizations.c.id == organization_id))
