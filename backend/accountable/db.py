"""The database: where it lives, the engine, and the first start.

This is the only file with SQLite-specific code. Moving to Postgres should mean
changing this file, not searching through the queries.
"""

import os
import sqlite3
import threading
from collections.abc import Callable, Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import Connection, Engine, Insert, create_engine, event

from accountable.tables import metadata

ROOT = Path(__file__).resolve().parents[2]
BUSY_TIMEOUT_SECONDS = 10

# One lock serializes the app's writes, so two quick moves can't renumber a column at once.
# `npm run seed` runs in another process; the busy timeout covers that.
_write_lock = threading.Lock()


def database_path() -> Path:
    """`ACCOUNTABLE_DB` if set, otherwise `data/accountable.db`."""
    configured = os.environ.get("ACCOUNTABLE_DB")
    return Path(configured) if configured else ROOT / "data" / "accountable.db"


def creating_path(path: Path) -> Path:
    """The temporary name used while a new database is being filled. Ends in .db so git ignores it."""
    return path.with_name(f"{path.stem}.creating.db")


def make_engine(path: Path) -> Engine:
    engine = create_engine(
        f"sqlite:///{path.as_posix()}",
        connect_args={"timeout": BUSY_TIMEOUT_SECONDS, "check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def on_connect(dbapi_connection, _record):
        # Foreign keys are off by default in SQLite. Switch them on without raw SQL.
        dbapi_connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)
        # Let SQLAlchemy, not the sqlite3 module, decide when transactions begin.
        dbapi_connection.isolation_level = None

    @event.listens_for(engine, "begin")
    def on_begin(conn: Connection):
        # Writes take the write lock up front, so a read-then-write transaction never
        # has to upgrade its lock and fail with "database is locked".
        immediate = conn.get_execution_options().get("write", False)
        conn.exec_driver_sql("BEGIN IMMEDIATE" if immediate else "BEGIN")

    return engine


@contextmanager
def read(engine: Engine) -> Generator[Connection]:
    with engine.connect() as conn, conn.begin():
        yield conn


@contextmanager
def write(engine: Engine) -> Generator[Connection]:
    """One transaction for a write. Everything in it happens, or nothing does."""
    with _write_lock, engine.connect().execution_options(write=True) as conn, conn.begin():
        yield conn


def insert_one(conn: Connection, statement: Insert) -> int:
    """Inserts one row and returns its new id."""
    primary_key = conn.execute(statement).inserted_primary_key
    if primary_key is None:
        raise RuntimeError(f"Inserting into {statement.table} didn't return the new row's id.")
    return primary_key[0]


def foreign_keys_on(engine: Engine) -> bool:
    with engine.connect() as conn:
        raw = conn.connection.dbapi_connection
        if raw is None:
            raise RuntimeError("Can't check foreign keys: the database connection is closed.")
        return bool(raw.getconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY))


def open_database(path: Path, fill: Callable[[Connection], None]) -> Engine:
    """Opens the database, creating and filling it first if it doesn't exist yet.

    A new database is built under a temporary name and renamed once its tables and
    sample data are in, so an interrupted first start can't leave an empty one behind.
    An existing database is never filled, even if it's empty (M1).
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        temporary = creating_path(path)
        temporary.unlink(missing_ok=True)  # left over from an interrupted start
        engine = make_engine(temporary)
        try:
            metadata.create_all(engine)
            with write(engine) as conn:
                fill(conn)
        finally:
            # Windows can't rename a file that any connection still holds open.
            engine.dispose()
        os.replace(temporary, path)

    engine = make_engine(path)
    metadata.create_all(engine)
    return engine


def wipe(conn: Connection) -> None:
    """Deletes every row, leaving the file and tables in place."""
    # Id counters aren't reset, so an old address can never open a different record.
    for table in reversed(metadata.sorted_tables):
        conn.execute(table.delete())
