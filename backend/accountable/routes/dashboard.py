from datetime import date, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import Engine

from accountable import dashboard as figures
from accountable import db
from accountable.deps import get_engine, get_now, get_today
from accountable.schemas.dashboard import Dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def dashboard(engine: Engine = Depends(get_engine), today: date = Depends(get_today), now: datetime = Depends(get_now)):
    """Everything on the dashboard in one reply."""
    with db.read(engine) as conn:
        return figures.dashboard(conn, today, now)
