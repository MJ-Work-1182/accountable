"""S1 to S5, with today fixed."""

from datetime import date, timedelta

import pytest
from conftest import NOW, TODAY, add_contact, add_deal, add_org, changes_for, get_deal
from sqlalchemy import select

from accountable import rules
from accountable.tables import contacts

PAST = date(2026, 5, 1)
FUTURE = date(2026, 8, 31)


def change(conn, deal_id, stage, given=None):
    return rules.apply_stage_change(conn, get_deal(conn, deal_id), stage, TODAY, NOW, given)


@pytest.mark.parametrize(
    ("start", "target", "probability"),
    [
        ("new", "qualified", 25),
        ("qualified", "proposal", 50),
        ("proposal", "negotiation", 75),
        ("negotiation", "new", 10),
    ],
)
def test_to_an_open_stage_takes_its_usual_probability_and_keeps_the_close_date(conn, start, target, probability):
    deal_id = add_deal(conn, add_org(conn), stage=start, close_date=FUTURE)
    change(conn, deal_id, target)
    deal = get_deal(conn, deal_id)
    assert (deal.stage, deal.probability, deal.close_date) == (target, probability, FUTURE)
    assert changes_for(conn, deal_id) == [(start, target)]


@pytest.mark.parametrize(("target", "probability"), [("won", 100), ("lost", 0)])
def test_to_won_or_lost_sets_probability_and_todays_close_date(conn, target, probability):
    deal_id = add_deal(conn, add_org(conn), stage="proposal", close_date=FUTURE)
    result = change(conn, deal_id, target)
    deal = get_deal(conn, deal_id)
    assert (deal.stage, deal.probability, deal.close_date) == (target, probability, TODAY)
    assert changes_for(conn, deal_id) == [("proposal", target)]
    assert result.values == {"stage": target, "probability": probability, "close_date": TODAY}


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_reopened_deal_keeps_its_close_date_and_shows_as_late(conn, closed):
    deal_id = add_deal(conn, add_org(conn), stage=closed, close_date=PAST)
    change(conn, deal_id, "negotiation")
    deal = get_deal(conn, deal_id)
    assert (deal.stage, deal.probability, deal.close_date) == ("negotiation", 75, PAST)
    assert rules.is_late(deal.stage, deal.close_date, TODAY)
    assert changes_for(conn, deal_id) == [(closed, "negotiation")]


def test_within_the_same_column_changes_nothing_and_adds_no_entry(conn):
    org = add_org(conn)
    deal_id = add_deal(conn, org, stage="proposal", probability=40, close_date=PAST)
    add_deal(conn, org, name="Other", stage="proposal", position=1)
    result = rules.move(conn, get_deal(conn, deal_id), "proposal", 1, TODAY, NOW)
    deal = get_deal(conn, deal_id)
    assert not result.changed
    assert (deal.probability, deal.close_date, deal.position) == (40, PAST, 1)
    assert changes_for(conn, deal_id) == []


def test_typed_probability_and_close_date_win_over_the_rules(conn):
    deal_id = add_deal(conn, add_org(conn), stage="proposal", close_date=FUTURE)
    change(conn, deal_id, "won", rules.Given(probability=90, close_date=date(2026, 6, 2)))
    deal = get_deal(conn, deal_id)
    assert (deal.stage, deal.probability, deal.close_date) == ("won", 90, date(2026, 6, 2))


def test_typed_probability_wins_on_a_move_to_an_open_stage(conn):
    deal_id = add_deal(conn, add_org(conn), stage="new")
    change(conn, deal_id, "qualified", rules.Given(probability=35))
    assert get_deal(conn, deal_id).probability == 35


def test_hand_set_probability_stays_until_the_next_stage_change(conn):
    org = add_org(conn)
    deal_id = add_deal(conn, org, stage="proposal", probability=40)
    add_deal(conn, org, name="Other", stage="proposal", position=1)
    rules.move(conn, get_deal(conn, deal_id), "proposal", 1, TODAY, NOW)
    assert get_deal(conn, deal_id).probability == 40
    change(conn, deal_id, "negotiation")
    assert get_deal(conn, deal_id).probability == 75


def test_same_stage_is_not_a_change(conn):
    deal_id = add_deal(conn, add_org(conn), stage="qualified", probability=30)
    result = change(conn, deal_id, "qualified")
    assert not result.changed
    assert get_deal(conn, deal_id).probability == 30
    assert changes_for(conn, deal_id) == []


def test_a_stage_change_never_changes_the_contacts_status(conn):
    org = add_org(conn)
    contact_id = add_contact(conn, organization_id=org, status="lead")
    deal_id = add_deal(conn, org, stage="negotiation", main_contact_id=contact_id)
    change(conn, deal_id, "won")
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar_one()
    assert status == "lead"


def test_is_late():
    assert rules.is_late("proposal", TODAY - timedelta(days=1), TODAY)
    assert not rules.is_late("proposal", TODAY, TODAY), "a deal due today isn't late"
    assert not rules.is_late("proposal", TODAY + timedelta(days=1), TODAY)
    assert not rules.is_late("won", TODAY - timedelta(days=30), TODAY)
    assert not rules.is_late("lost", TODAY - timedelta(days=30), TODAY)


def test_stage_change_text():
    assert rules.stage_change_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"
    assert rules.stage_change_text(None, "new") == "Created in New"


def test_usual_probabilities():
    assert rules.USUAL_PROBABILITY == {
        "new": 10,
        "qualified": 25,
        "proposal": 50,
        "negotiation": 75,
        "won": 100,
        "lost": 0,
    }
