"""Required fields, F5, F6 and the activity check, with a plain message for each field."""

from datetime import datetime

import pytest
from conftest import new_deal, new_org
from sqlalchemy.exc import IntegrityError

from accountable import db
from accountable.tables import activities


def fields(response):
    assert response.status_code == 422, response.json()
    body = response.json()
    assert isinstance(body["detail"], str) and body["detail"]
    return body["fields"]


def test_required_fields(client):
    assert fields(client.post("/api/organizations", json={})) == {"name": "Enter a name."}
    assert fields(client.post("/api/organizations", json={"name": "   "})) == {"name": "Enter a name."}
    assert fields(client.post("/api/contacts", json={"status": "lead"})) == {"name": "Enter a name."}
    assert fields(client.post("/api/deals", json={})) == {
        "name": "Enter a name.",
        "organization_id": "Choose an organization.",
        "value": "Enter a value of $0 or more.",
    }
    org = new_org(client)
    assert fields(client.post("/api/deals", json={"name": "X", "organization_id": org["id"], "value": 10})) == {
        "close_date": "Choose a close date."
    }
    assert fields(client.post("/api/activities", json={"contact_id": 1})) == {
        "description": "Describe what happened.",
        "occurred_at": "Enter when it happened.",
    }


def test_a_deal_cant_be_saved_without_an_organization(client):
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": None, "value": 10, "close_date": "2026-07-01"}
    )
    assert fields(response) == {"organization_id": "Choose an organization."}
    org = new_org(client)
    deal = new_deal(client, org["id"])
    assert fields(client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})) == {
        "organization_id": "Choose an organization."
    }


def test_a_single_field_error_is_the_detail(client):
    response = client.post("/api/organizations", json={})
    assert response.json()["detail"] == "Enter a name."


@pytest.mark.parametrize(
    ("email", "ok"),
    [
        ("maria@northwind.example", True),
        ("maria.lopez+crm@mail.example", True),
        ("maria", False),
        ("maria@", False),
        ("a b@c.d", False),
        ("", True),
    ],
)
def test_email(client, email, ok):
    response = client.post("/api/contacts", json={"name": "Maria", "email": email})
    if ok:
        assert response.status_code == 201
    else:
        assert fields(response) == {"email": "Enter an email address such as maria@example.com."}


@pytest.mark.parametrize(
    ("website", "saved"),
    [
        ("northwind.example", "https://northwind.example"),
        ("http://northwind.example/about", "http://northwind.example/about"),
        ("https://www.northwind.example", "https://www.northwind.example"),
        ("localhost:3000", "https://localhost:3000"),
        ("", None),
        ("javascript:alert(1)", False),
        ("ftp://files.example", False),
        ("data:text/html,hi", False),
        ("https://", False),
        ("north wind.example", False),
    ],
)
def test_website(client, website, saved):
    response = client.post("/api/organizations", json={"name": "N", "website": website})
    if saved is False:
        assert fields(response) == {"website": "Enter a web address starting with http:// or https://."}
    else:
        assert response.json()["website"] == saved


@pytest.mark.parametrize(
    ("value", "cents_or_message"),
    [
        (0, 0),
        (48000, 48000),
        ("48000.50", 48000.5),
        (0.01, 0.01),
        (-1, "Enter a value of $0 or more."),
        ("abc", "Enter a value of $0 or more."),
        (12.345, "Enter the value with no more than two decimal places."),
        (True, "Enter a value of $0 or more."),
    ],
)
def test_value(client, value, cents_or_message):
    org = new_org(client)
    response = client.post(
        "/api/deals", json={"name": "D", "organization_id": org["id"], "value": value, "close_date": "2026-07-01"}
    )
    if isinstance(cents_or_message, str):
        assert fields(response) == {"value": cents_or_message}
    else:
        assert response.json()["value"] == cents_or_message


@pytest.mark.parametrize("probability", [-1, 101, 50.5, "high"])
def test_probability(client, probability):
    org = new_org(client)
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "value": 1,
            "close_date": "2026-07-01",
            "probability": probability,
        },
    )
    assert fields(response) == {"probability": "Enter a whole number from 0 to 100."}


def test_probability_edges(client):
    org = new_org(client)
    for p in (0, 100):
        assert new_deal(client, org["id"], probability=p)["probability"] == p


def test_won_or_lost_close_date_cant_be_after_today(client):
    org = new_org(client)
    message = {"close_date": "A won or lost deal can't close after today."}
    response = client.post(
        "/api/deals",
        json={"name": "D", "organization_id": org["id"], "value": 1, "stage": "won", "close_date": "2026-06-18"},
    )
    assert fields(response) == message
    deal = new_deal(client, org["id"], stage="won", close_date="2026-06-17")
    assert fields(client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-07-01"})) == message
    # An open deal can close on any date, and moving one to Lost with a future typed date is refused.
    open_deal = new_deal(client, org["id"], close_date="2027-01-01")
    assert (
        fields(client.patch(f"/api/deals/{open_deal['id']}", json={"stage": "lost", "close_date": "2026-12-01"}))
        == message
    )


def test_unknown_stage_status_and_type(client):
    org = new_org(client)
    assert fields(
        client.post(
            "/api/deals",
            json={"name": "D", "organization_id": org["id"], "value": 1, "close_date": "2026-07-01", "stage": "maybe"},
        )
    ) == {"stage": "Choose a stage."}
    assert fields(client.post("/api/contacts", json={"name": "C", "status": "vip"})) == {
        "status": "Choose lead, qualified or customer."
    }
    assert fields(
        client.post(
            "/api/activities",
            json={"contact_id": 1, "description": "x", "occurred_at": "2026-06-16T10:00:00Z", "type": "fax"},
        )
    ) == {"type": "Choose note, call or email."}


def test_links_to_missing_records(client):
    assert fields(
        client.post("/api/deals", json={"name": "D", "organization_id": 999, "value": 1, "close_date": "2026-07-01"})
    ) == {"organization_id": "That organization no longer exists. Choose another."}
    assert fields(client.post("/api/contacts", json={"name": "C", "organization_id": 999})) == {
        "organization_id": "That organization no longer exists. Choose another."
    }


def test_an_activity_needs_exactly_one_parent(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])
    both = {"contact_id": 1, "deal_id": deal["id"], "description": "x", "occurred_at": "2026-06-16T10:00:00Z"}
    assert fields(client.post("/api/activities", json=both)) == {
        "contact_id": "Log the activity on one contact or one deal."
    }
    neither = {"description": "x", "occurred_at": "2026-06-16T10:00:00Z"}
    assert fields(client.post("/api/activities", json=neither)) == {
        "contact_id": "Log the activity on one contact or one deal."
    }


def test_the_activity_check_constraint(engine):
    with pytest.raises(IntegrityError), db.write(engine) as conn:
        conn.execute(activities.insert().values(type="note", description="x", occurred_at=datetime(2026, 6, 16, 10)))


def test_fields_that_cant_be_emptied_on_edit(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])
    assert fields(client.patch(f"/api/deals/{deal['id']}", json={"stage": None})) == {"stage": "Choose a stage."}
    assert fields(client.patch(f"/api/deals/{deal['id']}", json={"name": ""})) == {"name": "Enter a name."}
    assert fields(client.patch(f"/api/organizations/{org['id']}", json={"name": None})) == {"name": "Enter a name."}


def test_unknown_fields_are_refused(client):
    assert fields(client.post("/api/organizations", json={"name": "N", "colour": "red"})) == {
        "colour": "This field isn't recognized."
    }


def test_a_body_that_isnt_an_object(client):
    response = client.post("/api/organizations", json=["a"])
    assert response.status_code == 422
    assert response.json()["detail"] == "Send the details as a JSON object."


def test_an_unexpected_error_still_answers_in_json(crashing_client):
    """The frontend reads a plain-text 500 as "can't reach the backend", so a crash must answer in JSON (N5, N6)."""
    from accountable.deps import get_today
    from accountable.main import app

    def broken():
        raise RuntimeError("something unexpected")

    app.dependency_overrides[get_today] = broken
    response = crashing_client.get("/api/meta")
    assert response.status_code == 500
    assert response.headers["content-type"].startswith("application/json")
    assert response.json() == {"detail": "Something went wrong. Try again."}
