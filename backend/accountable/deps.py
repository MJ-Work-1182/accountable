"""What every request needs, worked out once per request and passed down.

Rules never read the clock themselves. Later, today can come from each user's time zone.
"""

from collections.abc import Iterator
from datetime import date, datetime

from fastapi import Request
from sqlalchemy import Connection, Engine

from accountable import db
from accountable.tables import utcnow


def local_today() -> date:
    """Today on this computer."""
    return date.today()


def get_today() -> date:
    return local_today()


def get_now() -> datetime:
    """Now, in UTC."""
    return utcnow()


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


def reading(request: Request) -> Iterator[Connection]:
    with db.read(get_engine(request)) as conn:
        yield conn
