from datetime import date, datetime, tzinfo

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from accountable import dashboard as figures
from accountable import db
from accountable.deps import get_engine, get_now, get_today, get_zone
from accountable.schemas.dashboard import Dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def dashboard(
    engine: Engine = Depends(get_engine),
    today: date = Depends(get_today),
    now: datetime = Depends(get_now),
    zone: tzinfo = Depends(get_zone),
):
    """Everything on the dashboard in one reply."""
    with db.read(engine) as conn:
        return figures.dashboard(conn, today, now, zone)
