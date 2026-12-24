"""What every area's models share: money, times, plain-words checks and error messages."""

import re
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation
from typing import Annotated, Any
from urllib.parse import urlparse

from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, BeforeValidator, ConfigDict, PlainSerializer

MAX_DOLLARS = Decimal(10000000000)


class Model(BaseModel):
    """Request models refuse fields they don't know, so a typo can't be silently ignored."""

    model_config = ConfigDict(extra="forbid")


# Money: dollars on the wire, whole cents inside.


def _money_in(value: Any) -> int:
    if isinstance(value, bool) or value is None or value == "":
        raise ValueError("Enter a value of $0 or more.")
    try:
        amount = Decimal(str(value).replace(",", "").replace("$", "").strip())
    except InvalidOperation:
        raise ValueError("Enter a value of $0 or more.") from None
    if not amount.is_finite() or amount < 0:
        raise ValueError("Enter a value of $0 or more.")
    if amount >= MAX_DOLLARS:
        raise ValueError("Enter a value under $10,000,000,000.")
    if amount != amount.quantize(Decimal("0.01")):
        raise ValueError("Enter the value with no more than two decimal places.")
    return int(amount * 100)


def _cents_out(cents: int) -> float | int:
    return cents // 100 if cents % 100 == 0 else cents / 100


MoneyIn = Annotated[int, BeforeValidator(_money_in)]
"""A value in dollars from the form, checked and turned into whole cents."""

Money = Annotated[int, PlainSerializer(_cents_out, return_type=float)]
"""Whole cents inside, sent as a number of dollars."""


# Times: stored in UTC without a zone, sent with a Z.


def _utc_out(moment: datetime) -> str:
    return moment.replace(microsecond=0).isoformat() + "Z"


UtcDateTime = Annotated[datetime, PlainSerializer(_utc_out, return_type=str)]


def to_utc(moment: datetime) -> datetime:
    """A time from the browser, with its zone, to UTC without a zone for storage."""
    if moment.tzinfo is not None:
        moment = moment.astimezone(UTC).replace(tzinfo=None)
    return moment


# Plain-words checks shared by the areas.


def required_text(message: str):
    def check(value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError(message)
        return value.strip()

    return BeforeValidator(check)


def not_null(message: str):
    """For edits: a field that can be left out, but not sent empty."""

    def check(value: Any) -> Any:
        if value is None or value == "":
            raise ValueError(message)
        return value

    return BeforeValidator(check)


def _optional_text(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value.strip() or None
    # A ValueError, not a TypeError, so pydantic turns it into a field message rather than a 500.
    raise ValueError("Enter text.")


OptionalText = Annotated[str | None, BeforeValidator(_optional_text)]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _email(value: Any) -> str | None:
    text = _optional_text(value)
    if text is not None and not EMAIL.match(text):
        raise ValueError("Enter an email address such as maria@example.com.")
    return text


Email = Annotated[str | None, BeforeValidator(_email)]


def _website(value: Any) -> str | None:
    """http or https only, so a saved link can't run a script. https:// is added if left off."""
    text = _optional_text(value)
    if text is None:
        return None
    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", text):
        if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", text) and not re.match(r"^[^:/]+:\d", text):
            raise ValueError("Enter a web address starting with http:// or https://.")
        text = f"https://{text}"
    parsed = urlparse(text)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc or " " in text:
        raise ValueError("Enter a web address starting with http:// or https://.")
    return text


Website = Annotated[str | None, BeforeValidator(_website)]


# Errors in plain words, with a message for each field.

REQUIRED = {
    "name": "Enter a name.",
    "organization_id": "Choose an organization.",
    "stage": "Choose a stage.",
    "status": "Choose a status.",
    "value": "Enter a value of $0 or more.",
    "close_date": "Choose a close date.",
    "probability": "Enter a whole number from 0 to 100.",
    "type": "Choose note, call or email.",
    "description": "Describe what happened.",
    "occurred_at": "Enter when it happened.",
    "index": "Choose a place in the column.",
}

INVALID = {
    "organization_id": "Choose an organization.",
    "main_contact_id": "Choose a contact.",
    "contact_id": "Choose a contact.",
    "deal_id": "Choose a deal.",
    "stage": "Choose a stage.",
    "status": "Choose lead, qualified or customer.",
    "probability": "Enter a whole number from 0 to 100.",
    "close_date": "Enter a date, such as 2026-12-22.",
    "follow_up_date": "Enter a date, such as 2026-12-22.",
    "occurred_at": "Enter a date and time.",
    "follow_up_done": "Choose done or not done.",
    "type": "Choose note, call or email.",
    "index": "Choose a place in the column.",
}


def field_errors(fields: dict[str, str]) -> HTTPException:
    """A 422 for checks the routes make, in the same shape as validation errors."""
    return HTTPException(status_code=422, detail={"detail": "Check the highlighted fields.", "fields": fields})


def _message(error: dict) -> tuple[str | None, str]:
    loc = [part for part in error.get("loc", ()) if part != "body"]
    field = str(loc[0]) if loc else None
    kind = error.get("type", "")
    if kind == "value_error":
        return field, str(error.get("msg", "")).removeprefix("Value error, ")
    if kind == "missing":
        return field, REQUIRED.get(field or "", "Fill in this field.")
    if kind == "extra_forbidden":
        return field, "This field isn't recognized."
    if field is None:
        return None, "Send the details as a JSON object."
    return field, INVALID.get(field) or REQUIRED.get(field) or "Check this value."


async def validation_error_handler(_request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    general = None
    for error in exc.errors():
        field, message = _message(error)
        if field is None or error.get("loc", ())[0] != "body":
            general = general or message
        else:
            fields.setdefault(field, message)
    detail = general if general and not fields else "Check the highlighted fields."
    if len(fields) == 1 and not general:
        detail = next(iter(fields.values()))
    return JSONResponse(status_code=422, content={"detail": detail, "fields": fields})


async def http_error_handler(_request, exc: HTTPException) -> JSONResponse:
    """Every error body has a `detail` in plain words that the frontend can show as it is."""
    if isinstance(exc.detail, dict):
        content = dict(exc.detail)
        fields = content.get("fields") or {}
        if len(fields) == 1:
            content["detail"] = next(iter(fields.values()))
    elif exc.status_code == 404 and exc.detail == "Not Found":
        content = {"detail": "There's nothing at this address."}
    else:
        content = {"detail": exc.detail}
    return JSONResponse(status_code=exc.status_code, content=content, headers=getattr(exc, "headers", None))


async def unexpected_error_handler(_request, _exc: Exception) -> JSONResponse:
    """An unexpected error still answers in JSON, so the frontend can tell it apart from the
    backend being unreachable: it shows "Try again" (N6), not the connection-lost banner (N5)."""
    return JSONResponse(status_code=500, content={"detail": "Something went wrong. Try again."})


def not_found(kind: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"This {kind} no longer exists.")


def iso_date(day: date | None) -> str | None:
    return day.isoformat() if day else None
