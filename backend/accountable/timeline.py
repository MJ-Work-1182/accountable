"""Timelines: activities and stage changes merged, newest first, each entry once.

A deal's timeline has its activities and stage changes. A contact's has their own
activities, plus those of the deals where they're the main contact now, so entries
follow a deal when its main contact changes.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, func, select, union_all

from accountable.rules import stage_change_text
from accountable.tables import activities, contacts, deals, stage_changes


def _activity_entry(row: Any, deal: tuple[int, str] | None = None) -> dict:
    return {
        "kind": "activity",
        "id": row.id,
        "at": row.occurred_at,
        "type": row.type,
        "description": row.description,
        "follow_up_date": row.follow_up_date.isoformat() if row.follow_up_date else None,
        "follow_up_done": bool(row.follow_up_done),
        "editable": True,
        "deal": {"id": deal[0], "name": deal[1]} if deal else None,
    }


def _stage_entry(row: Any, deal: tuple[int, str] | None = None) -> dict:
    return {
        "kind": "stage_change",
        "id": row.id,
        "at": row.changed_at,
        "type": None,
        "description": stage_change_text(row.from_stage, row.to_stage),
        "editable": False,
        "deal": {"id": deal[0], "name": deal[1]} if deal else None,
    }


def _newest_first(entries: list[dict]) -> list[dict]:
    # Ties: activities after stage changes at the same moment, then the newest id first.
    return sorted(entries, key=lambda e: (e["at"], e["kind"] == "stage_change", e["id"]), reverse=True)


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    acts = conn.execute(select(activities).where(activities.c.deal_id == deal_id))
    changes = conn.execute(select(stage_changes).where(stage_changes.c.deal_id == deal_id))
    return _newest_first([_activity_entry(r) for r in acts] + [_stage_entry(r) for r in changes])


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    own = conn.execute(select(activities).where(activities.c.contact_id == contact_id))
    their_deals = {
        r.id: (r.id, r.name)
        for r in conn.execute(select(deals.c.id, deals.c.name).where(deals.c.main_contact_id == contact_id))
    }
    entries = [_activity_entry(r) for r in own]
    if their_deals:
        ids = list(their_deals)
        for r in conn.execute(select(activities).where(activities.c.deal_id.in_(ids))):
            entries.append(_activity_entry(r, their_deals[r.deal_id]))
        for r in conn.execute(select(stage_changes).where(stage_changes.c.deal_id.in_(ids))):
            entries.append(_stage_entry(r, their_deals[r.deal_id]))
    return _newest_first(entries)


def page(entries: list[dict], limit: int, offset: int) -> dict:
    return {
        "entries": entries[offset : offset + limit],
        "total": len(entries),
        "has_more": offset + limit < len(entries),
    }


def last_activity_by_contact(conn: Connection, contact_id: int | None = None) -> dict[int, datetime]:
    """The time of the newest entry on each contact's timeline, in three grouped queries.

    Given a `contact_id`, only that contact's is worked out.
    """
    own = (
        select(activities.c.contact_id.label("contact_id"), func.max(activities.c.occurred_at).label("at"))
        .where(activities.c.contact_id.is_not(None))
        .group_by(activities.c.contact_id)
    )
    deal_acts = (
        select(deals.c.main_contact_id.label("contact_id"), func.max(activities.c.occurred_at).label("at"))
        .join(deals, deals.c.id == activities.c.deal_id)
        .where(deals.c.main_contact_id.is_not(None))
        .group_by(deals.c.main_contact_id)
    )
    deal_changes = (
        select(deals.c.main_contact_id.label("contact_id"), func.max(stage_changes.c.changed_at).label("at"))
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(deals.c.main_contact_id.is_not(None))
        .group_by(deals.c.main_contact_id)
    )
    if contact_id is not None:
        own = own.where(activities.c.contact_id == contact_id)
        deal_acts = deal_acts.where(deals.c.main_contact_id == contact_id)
        deal_changes = deal_changes.where(deals.c.main_contact_id == contact_id)
    latest: dict[int, datetime] = {}
    for row in conn.execute(union_all(own, deal_acts, deal_changes)):
        at = row.at
        if isinstance(at, str):  # max() over a union can come back as text
            at = datetime.fromisoformat(at)
        if row.contact_id not in latest or at > latest[row.contact_id]:
            latest[row.contact_id] = at
    return latest


def recent_entries(conn: Connection, now: datetime, limit: int) -> list[dict]:
    """The newest timeline entries across everything, leaving out anything dated after now."""
    acts = conn.execute(
        select(activities, deals.c.name.label("deal_name"), contacts.c.name.label("contact_name"))
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .where(activities.c.occurred_at <= now)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    changes = conn.execute(
        select(stage_changes, deals.c.name.label("deal_name"))
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(stage_changes.c.changed_at <= now)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    entries = []
    for r in acts:
        entry = _activity_entry(r, (r.deal_id, r.deal_name) if r.deal_id else None)
        entry["contact"] = {"id": r.contact_id, "name": r.contact_name} if r.contact_id else None
        entries.append(entry)
    for r in changes:
        entries.append(_stage_entry(r, (r.deal_id, r.deal_name)))
    return _newest_first(entries)[:limit]
