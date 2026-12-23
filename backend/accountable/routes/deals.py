from datetime import date, datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection, Engine, func, select

from accountable import db, rules, timeline
from accountable.deps import get_engine, get_now, get_today
from accountable.schemas.activities import Timeline
from accountable.schemas.common import field_errors, not_found
from accountable.schemas.deals import DealCreate, DealDeletePreview, DealRow, DealUpdate, check_close_date
from accountable.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/deals", tags=["deals"])


def deal_rows(conn: Connection, today: date, *conditions) -> list[dict]:
    """Deals with their organization and main contact names, late and expected revenue worked out."""
    query = (
        select(deals, organizations.c.name.label("organization_name"), contacts.c.name.label("main_contact_name"))
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.main_contact_id)
        .where(*conditions)
        .order_by(deals.c.stage, deals.c.position, deals.c.id)
    )
    return [
        {
            **row._asdict(),
            "value": row.value_cents,
            "close_date": row.close_date.isoformat(),
            "late": rules.is_late(row.stage, row.close_date, today),
            "expected": rules.expected_cents(row.value_cents, row.probability) if rules.is_open(row.stage) else None,
        }
        for row in conn.execute(query)
    ]


def one_deal(conn: Connection, deal_id: int, today: date) -> dict:
    rows = deal_rows(conn, today, deals.c.id == deal_id)
    if not rows:
        raise not_found("deal")
    return rows[0]


def _current(conn: Connection, deal_id: int):
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("deal")
    return row


def _check_links(conn: Connection, organization_id: int | None, contact_id: int | None) -> None:
    if organization_id is not None and not conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first():
        raise field_errors({"organization_id": "That organization no longer exists. Choose another."})
    if contact_id is not None and not conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first():
        raise field_errors({"main_contact_id": "That contact no longer exists. Choose another."})


@router.get("", response_model=list[DealRow])
def list_deals(engine: Engine = Depends(get_engine), today: date = Depends(get_today)):
    with db.read(engine) as conn:
        return deal_rows(conn, today)


@router.post("", response_model=DealRow, status_code=201)
def create_deal(
    body: DealCreate,
    engine: Engine = Depends(get_engine),
    today: date = Depends(get_today),
    now: datetime = Depends(get_now),
):
    close_date = body.close_date
    if close_date is None and body.stage in rules.CLOSED_STAGES:
        close_date = today
    check_close_date(body.stage, close_date, today)
    probability = body.probability if body.probability is not None else rules.USUAL_PROBABILITY[body.stage]
    with db.write(engine) as conn:
        _check_links(conn, body.organization_id, body.main_contact_id)
        new_id = conn.execute(
            deals.insert().values(
                name=body.name,
                organization_id=body.organization_id,
                main_contact_id=body.main_contact_id,
                stage=body.stage,
                value_cents=body.value,
                probability=probability,
                close_date=close_date,
                position=0,
                created_at=now,
                updated_at=now,
            )
        ).inserted_primary_key[0]
        # A new deal goes to the top of its column, with a "Created in" entry.
        rules.place_in_column(conn, new_id, body.stage, 0)
        rules.record_stage_change(conn, new_id, None, body.stage, now)
        return one_deal(conn, new_id, today)


@router.get("/{deal_id}", response_model=DealRow)
def get_deal(deal_id: int, engine: Engine = Depends(get_engine), today: date = Depends(get_today)):
    with db.read(engine) as conn:
        return one_deal(conn, deal_id, today)


@router.patch("/{deal_id}", response_model=DealRow)
def update_deal(
    deal_id: int,
    body: DealUpdate,
    engine: Engine = Depends(get_engine),
    today: date = Depends(get_today),
    now: datetime = Depends(get_now),
):
    values = body.model_dump(exclude_unset=True)
    with db.write(engine) as conn:
        deal = _current(conn, deal_id)
        _check_links(conn, values.get("organization_id"), values.get("main_contact_id"))

        new_stage = values.pop("stage", deal.stage)
        changing = new_stage != deal.stage
        # What the close date will be once the stage rules have run, for F6.
        if "close_date" in values:
            final_close = values["close_date"]
        elif changing and new_stage in rules.CLOSED_STAGES:
            final_close = today
        else:
            final_close = deal.close_date
        check_close_date(new_stage, final_close, today)

        if changing:
            # A probability or close date typed in the same save wins over the rules (S2).
            given = rules.Given(probability=values.pop("probability", None), close_date=values.pop("close_date", None))
            rules.apply_stage_change(conn, deal, new_stage, today, now, given)

        if "value" in values:
            values["value_cents"] = values.pop("value")
        if values:
            conn.execute(deals.update().where(deals.c.id == deal_id).values(**values, updated_at=now))
        elif changing:
            conn.execute(deals.update().where(deals.c.id == deal_id).values(updated_at=now))
        return one_deal(conn, deal_id, today)


@router.get("/{deal_id}/delete-preview", response_model=DealDeletePreview)
def delete_preview(deal_id: int, engine: Engine = Depends(get_engine)):
    with db.read(engine) as conn:
        deal = _current(conn, deal_id)
        count = conn.execute(select(func.count()).where(activities.c.deal_id == deal_id)).scalar_one()
    sentences = [f"Delete {deal.name}?"]
    if count:
        sentences.append(f"Its {count} {'activity' if count == 1 else 'activities'} will be deleted.")
    if deal.stage == "won":
        sentences.append("Its revenue will leave the dashboard.")
    sentences.append("This can't be undone.")
    return {"name": deal.name, "activity_count": count, "won": deal.stage == "won", "message": " ".join(sentences)}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, engine: Engine = Depends(get_engine)):
    # Its activities and stage history go with it (CASCADE).
    with db.write(engine) as conn:
        deal = _current(conn, deal_id)
        conn.execute(deals.delete().where(deals.c.id == deal_id))
        rules.renumber(conn, deal.stage, rules.column_ids(conn, deal.stage))


@router.get("/{deal_id}/timeline", response_model=Timeline)
def deal_timeline(
    deal_id: int,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    engine: Engine = Depends(get_engine),
):
    with db.read(engine) as conn:
        _current(conn, deal_id)
        return timeline.page(timeline.deal_timeline(conn, deal_id), limit, offset)
