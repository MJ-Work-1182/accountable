from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel

from accountable.schemas.common import Model, UtcDateTime, not_null, required_text

Description = Annotated[str, required_text("Describe what happened.")]
ActivityType = Literal["note", "call", "email"]


class ActivityCreate(Model):
    type: ActivityType = "note"
    description: Description
    occurred_at: datetime
    follow_up_date: date | None = None
    follow_up_done: bool = False
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityUpdate(Model):
    """The contact or deal can't be changed once an activity is logged."""

    type: Annotated[ActivityType | None, not_null("Choose note, call or email.")] = None
    description: Annotated[str | None, required_text("Describe what happened.")] = None
    occurred_at: Annotated[datetime | None, not_null("Enter when it happened.")] = None
    follow_up_date: date | None = None
    follow_up_done: Annotated[bool | None, not_null("Choose done or not done.")] = None


class Linked(BaseModel):
    id: int
    name: str


class TimelineEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    at: UtcDateTime
    type: str | None = None
    description: str
    follow_up_date: str | None = None
    follow_up_done: bool = False
    editable: bool
    deal: Linked | None = None
    contact: Linked | None = None


class Timeline(BaseModel):
    entries: list[TimelineEntry]
    total: int
    has_more: bool


class Activity(BaseModel):
    id: int
    type: str
    description: str
    occurred_at: UtcDateTime
    follow_up_date: date | None
    follow_up_done: bool
    contact_id: int | None
    deal_id: int | None
