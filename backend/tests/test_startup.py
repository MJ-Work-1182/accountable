"""M1: a new database is created and filled; an emptied one stays empty."""

from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from accountable import db, sample_data
from accountable.tables import activities, contacts, deals, organizations

TODAY = date(2026, 6, 17)
NOW = datetime(2026, 6, 17, 9, 30)


def fill(conn):
    sample_data.insert(conn, TODAY, NOW)


def count(engine, table) -> int:
    with db.read(engine) as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_a_new_database_is_created_and_filled(tmp_path):
    path = tmp_path / "data" / "accountable.db"
    engine = db.open_database(path, fill)
    assert path.exists()
    assert not db.creating_path(path).exists()
    assert [count(engine, t) for t in (organizations, contacts, deals, activities)] == [16, 50, 60, 180]
    engine.dispose()


def test_an_emptied_database_stays_empty_after_a_restart(tmp_path, monkeypatch):
    from accountable.main import app

    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "accountable.db"))
    # The first start creates the database and fills it with sample data.
    with TestClient(app, base_url="http://127.0.0.1"):
        engine = app.state.engine
        assert count(engine, deals) == 60
        with db.write(engine) as conn:
            db.wipe(conn)

    with TestClient(app, base_url="http://127.0.0.1") as restarted:
        engine = app.state.engine
        assert [count(engine, t) for t in (organizations, contacts, deals, activities)] == [0, 0, 0, 0]
        assert restarted.get("/api/meta").status_code == 200


def test_an_interrupted_first_start_leaves_no_database(tmp_path):
    path = tmp_path / "accountable.db"

    def fails_halfway(conn):
        conn.execute(organizations.insert().values(name="Half made"))
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        db.open_database(path, fails_halfway)
    assert not path.exists(), "no half-made database is left under the real name"

    # The next start clears the leftover and builds a complete one.
    engine = db.open_database(path, fill)
    assert count(engine, organizations) == 16
    assert not db.creating_path(path).exists()
    engine.dispose()


def test_a_stale_temporary_file_is_replaced(tmp_path):
    path = tmp_path / "accountable.db"
    db.creating_path(path).write_bytes(b"not a database")
    engine = db.open_database(path, fill)
    assert count(engine, deals) == 60
    engine.dispose()


def test_foreign_keys_are_on(engine):
    assert db.foreign_keys_on(engine)
    with pytest.raises(IntegrityError), db.write(engine) as conn:
        conn.execute(
            deals.insert().values(
                name="Orphan", organization_id=999, stage="new", value_cents=0, probability=10, close_date=TODAY
            )
        )
