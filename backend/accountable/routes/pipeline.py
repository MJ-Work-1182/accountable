from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Engine, select

from accountable import db, rules
from accountable.deps import get_engine, get_now, get_today
from accountable.routes.deals import deal_rows, one_deal
from accountable.schemas.common import not_found
from accountable.schemas.deals import DealMove, MoveResult, Pipeline
from accountable.tables import deals

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def pipeline(engine: Engine = Depends(get_engine), today: date = Depends(get_today)):
    """Every deal grouped by stage, in position order."""
    with db.read(engine) as conn:
        columns: dict[str, list[dict]] = {stage: [] for stage in rules.STAGES}
        for row in deal_rows(conn, today):
            columns[row["stage"]].append(row)
        return {"columns": columns}


@router.post("/deals/{deal_id}/move", response_model=MoveResult)
def move_deal(
    deal_id: int,
    body: DealMove,
    engine: Engine = Depends(get_engine),
    today: date = Depends(get_today),
    now: datetime = Depends(get_now),
):
    """A drop on the board. Returns the deal, what else changed (P8) and both columns' new order."""
    with db.write(engine) as conn:
        deal = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
        if deal is None:
            raise not_found("deal")
        result = rules.move(conn, deal, body.stage, body.index, today, now)
        if result.changed:
            conn.execute(deals.update().where(deals.c.id == deal_id).values(updated_at=now))
        changed = {
            key: (value.isoformat() if isinstance(value, date) else value)
            for key, value in result.values.items()
            if getattr(deal, key) != value
        }
        return {"deal": one_deal(conn, deal_id, today), "changed": changed, "columns": result.columns}
