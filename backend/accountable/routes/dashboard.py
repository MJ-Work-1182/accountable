from fastapi import APIRouter

from accountable import dashboard as figures
from accountable import db
from accountable.deps import AppEngine, Now, Today, Zone
from accountable.schemas.dashboard import Dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def dashboard(
    engine: AppEngine,
    today: Today,
    now: Now,
    zone: Zone,
):
    """Everything on the dashboard in one reply."""
    with db.read(engine) as conn:
        return figures.dashboard(conn, today, now, zone)
