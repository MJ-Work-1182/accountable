"""Each test gets a fresh temporary database, and today and the time zone are fixed."""

from contextlib import contextmanager
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from accountable import db
from accountable.deps import get_now, get_today, get_zone
from accountable.tables import activities, contacts, deals, metadata, organizations, stage_changes

# A Wednesday in the middle of a month, so "this month" and "the next 7 days" stay inside it.
TODAY = date(2026, 6, 17)
NOW = datetime(2026, 6, 17, 9, 30)


@pytest.fixture
def today() -> date:
    return TODAY


@pytest.fixture
def now() -> datetime:
    return NOW


@pytest.fixture
def engine(tmp_path):
    """An empty database with the tables in place."""
    engine = db.make_engine(tmp_path / "test.db")
    metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def conn(engine):
    with db.write(engine) as conn:
        yield conn


@contextmanager
def _app_client(tmp_path, monkeypatch, **client_options):
    """The app on an empty database (no sample data), with today, now and the time zone fixed."""
    from accountable.main import app

    path = tmp_path / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    # Make the database ahead of time, so the app opens it as an existing one and doesn't seed it.
    engine = db.make_engine(path)
    metadata.create_all(engine)
    engine.dispose()
    app.dependency_overrides[get_today] = lambda: TODAY
    app.dependency_overrides[get_now] = lambda: NOW
    app.dependency_overrides[get_zone] = lambda: UTC
    try:
        with TestClient(app, base_url="http://127.0.0.1", **client_options) as client:
            yield client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def client(tmp_path, monkeypatch):
    """The app on an empty database (no sample data), with today fixed."""
    with _app_client(tmp_path, monkeypatch) as client:
        yield client


@pytest.fixture
def crashing_client(tmp_path, monkeypatch):
    """Like `client`, but an unexpected error comes back as the browser would see it, not raised in the test."""
    with _app_client(tmp_path, monkeypatch, raise_server_exceptions=False) as client:
        yield client


@pytest.fixture
def seeded_client(tmp_path, monkeypatch):
    """The app on a brand-new database, which it fills with sample data."""
    from accountable.main import app

    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "accountable.db"))
    monkeypatch.setattr("accountable.deps.local_today", lambda: TODAY)
    app.dependency_overrides[get_today] = lambda: TODAY
    app.dependency_overrides[get_now] = lambda: NOW
    with TestClient(app, base_url="http://127.0.0.1") as client:
        yield client
    app.dependency_overrides.clear()


@pytest.fixture
def conn_for():
    """Opens a write transaction on a test client's database, for checks and setup."""
    return lambda client: db.write(client.app.state.engine)


# Helpers for putting rows straight into the database.


def add_org(conn, name="Northwind Traders", **values) -> int:
    return conn.execute(organizations.insert().values(name=name, **values)).inserted_primary_key[0]


def add_contact(conn, name="Maria Lopez", **values) -> int:
    values.setdefault("status", "lead")
    return conn.execute(contacts.insert().values(name=name, **values)).inserted_primary_key[0]


def add_deal(conn, org_id, name="Website redesign", stage="new", position=0, **values) -> int:
    from accountable.rules import USUAL_PROBABILITY

    values.setdefault("value_cents", 1_000_000)
    values.setdefault("probability", USUAL_PROBABILITY[stage])
    values.setdefault("close_date", TODAY)
    return conn.execute(
        deals.insert().values(name=name, organization_id=org_id, stage=stage, position=position, **values)
    ).inserted_primary_key[0]


def add_activity(conn, **values) -> int:
    values.setdefault("type", "note")
    values.setdefault("description", "Spoke about the project")
    values.setdefault("occurred_at", NOW)
    return conn.execute(activities.insert().values(**values)).inserted_primary_key[0]


def add_stage_change(conn, deal_id, from_stage, to_stage, changed_at) -> int:
    return conn.execute(
        stage_changes.insert().values(deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=changed_at)
    ).inserted_primary_key[0]


def get_deal(conn, deal_id):
    return conn.execute(select(deals).where(deals.c.id == deal_id)).one()


def column(conn, stage) -> list[tuple[int, int]]:
    """(id, position) pairs for a column, in order."""
    rows = conn.execute(select(deals.c.id, deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position))
    return [(r.id, r.position) for r in rows]


def changes_for(conn, deal_id) -> list[tuple[str | None, str]]:
    rows = conn.execute(
        select(stage_changes.c.from_stage, stage_changes.c.to_stage)
        .where(stage_changes.c.deal_id == deal_id)
        .order_by(stage_changes.c.id)
    )
    return [(r.from_stage, r.to_stage) for r in rows]


# Helpers for adding records through the API.


def new_org(client, name="Northwind Traders", **fields):
    response = client.post("/api/organizations", json={"name": name, **fields})
    assert response.status_code == 201, response.json()
    return response.json()


def new_contact(client, name="Maria Lopez", **fields):
    response = client.post("/api/contacts", json={"name": name, **fields})
    assert response.status_code == 201, response.json()
    return response.json()


def new_deal(client, org_id, name="Website redesign", **fields):
    fields.setdefault("value", 36000)
    fields.setdefault("close_date", "2026-07-15")
    response = client.post("/api/deals", json={"name": name, "organization_id": org_id, **fields})
    assert response.status_code == 201, response.json()
    return response.json()


def log(client, description="Spoke about the project", **fields):
    fields.setdefault("occurred_at", "2026-06-16T10:00:00Z")
    response = client.post("/api/activities", json={"description": description, **fields})
    assert response.status_code == 201, response.json()
    return response.json()
