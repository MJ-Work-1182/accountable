from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from accountable.schemas.common import Model, Money, MoneyIn, UtcDateTime, field_errors, not_null, required_text

Name = Annotated[str, required_text("Enter a name.")]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Probability = Annotated[int, Field(ge=0, le=100, strict=False)]


class DealCreate(Model):
    name: Name
    organization_id: Annotated[int, not_null("Choose an organization.")]
    main_contact_id: int | None = None
    stage: Stage = "new"
    value: MoneyIn
    probability: Probability | None = None
    close_date: date | None = None


class DealUpdate(Model):
    """Only the fields sent are changed. A new stage goes through `rules.apply_stage_change`."""

    name: Annotated[str | None, required_text("Enter a name.")] = None
    organization_id: Annotated[int | None, not_null("Choose an organization.")] = None
    main_contact_id: int | None = None
    stage: Annotated[Stage | None, not_null("Choose a stage.")] = None
    value: Annotated[MoneyIn | None, not_null("Enter a value of $0 or more.")] = None
    probability: Annotated[Probability | None, not_null("Enter a whole number from 0 to 100.")] = None
    close_date: Annotated[date | None, not_null("Choose a close date.")] = None


class DealMove(Model):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


def check_close_date(stage: str, close_date: date | None, today: date) -> None:
    """F6: a won or lost deal's close date can't be after today."""
    if close_date is None:
        raise field_errors({"close_date": "Choose a close date."})
    if stage in ("won", "lost") and close_date > today:
        raise field_errors({"close_date": "A won or lost deal can't close after today."})


class DealRow(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    main_contact_id: int | None
    main_contact_name: str | None
    stage: str
    value: Money
    probability: int
    expected: Money | None
    close_date: str
    late: bool
    position: int
    created_at: UtcDateTime


class DealDeletePreview(BaseModel):
    name: str
    activity_count: int
    won: bool
    message: str


class MoveResult(BaseModel):
    deal: DealRow
    changed: dict[str, str | int]
    columns: dict[str, list[int]]


class Pipeline(BaseModel):
    columns: dict[str, list[DealRow]]
