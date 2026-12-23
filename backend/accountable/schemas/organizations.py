from typing import Annotated

from pydantic import BaseModel

from accountable.schemas.common import Model, Money, OptionalText, Website, required_text

Name = Annotated[str, required_text("Enter a name.")]


class OrganizationCreate(Model):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(Model):
    """Only the fields sent are changed."""

    name: Annotated[str | None, required_text("Enter a name.")] = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationRow(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: Money


class LinkedContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: str
    email: str | None


class LinkedDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: Money
    close_date: str
    late: bool


class Organization(OrganizationRow):
    contacts: list[LinkedContact]
    deals: list[LinkedDeal]


class OrganizationDeletePreview(BaseModel):
    name: str
    contact_count: int
    deal_count: int
    can_delete: bool
    message: str
