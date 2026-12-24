"""Stage rules for deals.

No web code and no database setup: the connection is passed in, along with today and
now, so every rule can be tested with a fixed date.
"""

from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any

from sqlalchemy import Connection, select, update

from accountable.tables import deals, stage_changes

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """An open deal whose close date is before today. A deal due today isn't late."""
    return is_open(stage) and close_date is not None and close_date < today


def expected_cents(value_cents: int, probability: int) -> int:
    """Value × probability, rounded half up to the nearest cent, in whole numbers only."""
    return (value_cents * probability + 50) // 100


def stage_change_text(from_stage: str | None, to_stage: str) -> str:
    if from_stage is None:
        return f"Created in {STAGE_LABELS[to_stage]}"
    return f"Moved from {STAGE_LABELS[from_stage]} to {STAGE_LABELS[to_stage]}"


@dataclass
class Given:
    """Values typed in the same save as a stage change. They win over the rules (S2)."""

    probability: int | None = None
    close_date: date | None = None
    index: int | None = None


@dataclass
class StageChange:
    """What a stage change did, so the board can say what else changed (P8)."""

    changed: bool
    from_stage: str
    to_stage: str
    values: dict[str, Any] = field(default_factory=dict)
    columns: dict[str, list[int]] = field(default_factory=dict)


def column_ids(conn: Connection, stage: str, leave_out: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [row.id for row in conn.execute(query) if row.id != leave_out]


def renumber(conn: Connection, stage: str, ids: list[int]) -> None:
    """Numbers a column from 0 with no gaps, touching only the rows whose place changed."""
    current = {
        row.id: row.position for row in conn.execute(select(deals.c.id, deals.c.position).where(deals.c.stage == stage))
    }
    for position, deal_id in enumerate(ids):
        if current.get(deal_id) != position:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def place_in_column(conn: Connection, deal_id: int, stage: str, index: int) -> list[int]:
    """Puts a deal at `index` in its column (clamped to the column) and renumbers it."""
    ids = column_ids(conn, stage, leave_out=deal_id)
    index = max(0, min(index, len(ids)))
    ids.insert(index, deal_id)
    renumber(conn, stage, ids)
    return ids


def record_stage_change(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str, now: datetime) -> None:
    conn.execute(
        stage_changes.insert().values(deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=now)
    )


def apply_stage_change(
    conn: Connection,
    deal: Any,
    new_stage: str,
    today: date,
    now: datetime,
    given: Given | None = None,
) -> StageChange:
    """The one place a deal's stage changes, from the board, the form or the deal's page.

    Runs inside the caller's transaction, so a failure leaves nothing half done.
    `deal` is the deal's current row.
    """
    given = given or Given()
    old_stage = deal.stage
    if new_stage == old_stage:
        return StageChange(changed=False, from_stage=old_stage, to_stage=new_stage)

    record_stage_change(conn, deal.id, old_stage, new_stage, now)

    values: dict[str, Any] = {"stage": new_stage}
    values["probability"] = given.probability if given.probability is not None else USUAL_PROBABILITY[new_stage]
    if given.close_date is not None:
        values["close_date"] = given.close_date
    elif new_stage in CLOSED_STAGES:
        values["close_date"] = today
    # A deal reopened from Won or Lost keeps its close date, so it shows as late if that's past.

    conn.execute(update(deals).where(deals.c.id == deal.id).values(**values))
    target = place_in_column(conn, deal.id, new_stage, given.index if given.index is not None else 0)
    source = column_ids(conn, old_stage)
    renumber(conn, old_stage, source)
    return StageChange(
        changed=True,
        from_stage=old_stage,
        to_stage=new_stage,
        values=values,
        columns={old_stage: source, new_stage: target},
    )


def move(conn: Connection, deal: Any, stage: str, index: int, today: date, now: datetime) -> StageChange:
    """A move on the board: a new place in the same column, or a stage change to a place in another."""
    if stage == deal.stage:
        ids = place_in_column(conn, deal.id, stage, index)
        return StageChange(changed=False, from_stage=stage, to_stage=stage, columns={stage: ids})
    return apply_stage_change(conn, deal, stage, today, now, Given(index=index))
