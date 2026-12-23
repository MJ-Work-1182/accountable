"""The five tables. One file, because they refer to each other."""

from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
)

metadata = MetaData()


def utcnow() -> datetime:
    """Times are stored in UTC, without a zone."""
    return datetime.now(UTC).replace(tzinfo=None)


def _id() -> Column:
    return Column("id", Integer, primary_key=True)


def _created() -> Column:
    return Column("created_at", DateTime, nullable=False, default=utcnow)


def _updated() -> Column:
    return Column("updated_at", DateTime, nullable=False, default=utcnow, onupdate=utcnow)


# `sqlite_autoincrement` means a deleted record's id is never given to a new one.
organizations = Table(
    "organizations",
    metadata,
    _id(),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    _created(),
    _updated(),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    _id(),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("status", Text, nullable=False, default="lead"),
    _created(),
    _updated(),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="contact_status"),
    sqlite_autoincrement=True,
)

deals = Table(
    "deals",
    metadata,
    _id(),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", Text, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False, default=0),
    _created(),
    _updated(),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')", name="deal_stage"
    ),
    CheckConstraint("value_cents >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
    sqlite_autoincrement=True,
)

activities = Table(
    "activities",
    metadata,
    _id(),
    Column("type", Text, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    _created(),
    _updated(),
    # An activity relates to one contact or one deal, never both and never neither.
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="activity_one_parent"),
    CheckConstraint("type IN ('note', 'call', 'email')", name="activity_type"),
    sqlite_autoincrement=True,
)

stage_changes = Table(
    "stage_changes",
    metadata,
    _id(),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("from_stage", Text),  # blank for the "Created in" entry
    Column("to_stage", Text, nullable=False),
    Column("changed_at", DateTime, nullable=False, index=True),
    _created(),
    sqlite_autoincrement=True,
)
