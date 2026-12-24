"""What every request needs, worked out once per request and passed down.

Rules never read the clock or the time zone themselves. Later, today and the time zone can
come from each user.
"""

from collections.abc import Iterator
from datetime import date, datetime, timedelta, tzinfo
from typing import Annotated

from fastapi import Depends, Request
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


class ThisComputersZone(tzinfo):
    """This computer's time zone, with its summer-time rules for whatever date it's asked about."""

    @staticmethod
    def _local(moment: datetime) -> datetime:
        return moment.replace(tzinfo=None).astimezone()

    def utcoffset(self, moment: datetime | None) -> timedelta | None:
        return self._local(moment).utcoffset() if moment else None

    def dst(self, moment: datetime | None) -> timedelta | None:
        return self._local(moment).dst() if moment else None

    def tzname(self, moment: datetime | None) -> str | None:
        return self._local(moment).tzname() if moment else None


def get_zone() -> tzinfo:
    """The time zone that "today" and local midnight are in: this computer's, for now."""
    return ThisComputersZone()


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


def reading(request: Request) -> Iterator[Connection]:
    with db.read(get_engine(request)) as conn:
        yield conn


# Route parameters typed with these get their value from the matching dependency above.
AppEngine = Annotated[Engine, Depends(get_engine)]
Today = Annotated[date, Depends(get_today)]
Now = Annotated[datetime, Depends(get_now)]
Zone = Annotated[tzinfo, Depends(get_zone)]
