from typing import Annotated, Literal

from pydantic import BaseModel

from accountable.schemas.common import Email, Model, Money, OptionalText, UtcDateTime, not_null, required_text

Name = Annotated[str, required_text("Enter a name.")]
Status = Literal["lead", "qualified", "customer"]


class ContactCreate(Model):
    name: Name
    status: Status = "lead"
    organization_id: int | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None


class ContactUpdate(Model):
    """Only the fields sent are changed."""

    name: Annotated[str | None, required_text("Enter a name.")] = None
    status: Annotated[Status | None, not_null("Choose lead, qualified or customer.")] = None
    organization_id: int | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None


class ContactRow(BaseModel):
    id: int
    name: str
    status: str
    organization_id: int | None
    organization_name: str | None
    job_title: str | None
    email: str | None
    phone: str | None
    last_activity: UtcDateTime | None


class ContactDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: Money
    close_date: str
    late: bool
    organization_name: str


class Contact(ContactRow):
    deals: list[ContactDeal]


class ContactDeletePreview(BaseModel):
    name: str
    deal_count: int
    activity_count: int
    message: str
