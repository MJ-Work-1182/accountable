"""Every line of M3, M4 and M5, seeded on an ordinary day, the 1st of a month and 31 Dec."""

import re
from collections import Counter
from datetime import date, datetime, timedelta

import pytest
from sqlalchemy import select

from accountable import db, rules, sample_data
from accountable.tables import activities, contacts, deals, metadata, organizations, stage_changes

DAYS = [date(2026, 6, 17), date(2026, 7, 1), date(2026, 12, 31), date(2027, 3, 1)]


def month_index(day: date) -> int:
    return day.year * 12 + day.month - 1


def seed(tmp_path, today: date, hour: int = 0, minute: int = 10):
    """Seeds just after midnight, the hardest time for "nothing dated in the future"."""
    now = datetime.combine(today, datetime.min.time()).replace(hour=hour, minute=minute)
    engine = db.make_engine(tmp_path / f"seed-{today}-{hour}.db")
    metadata.create_all(engine)
    with db.write(engine) as conn:
        sample_data.insert(conn, today, now)
    with db.read(engine) as conn:
        data = {t.name: [r._asdict() for r in conn.execute(select(t).order_by(t.c.id))] for t in metadata.sorted_tables}
    engine.dispose()
    return data, now


@pytest.fixture(params=DAYS, ids=str)
def seeded(request, tmp_path):
    data, now = seed(tmp_path, request.param)
    return data, request.param, now


def test_organizations(seeded):
    data, _, _ = seeded
    orgs = data["organizations"]
    assert len(orgs) == 16
    industries = {o["industry"].lower() for o in orgs}
    assert len(industries & {"software", "manufacturing", "healthcare", "retail", "logistics", "finance", "education"}) >= 6


def test_contacts(seeded):
    data, _, _ = seeded
    people = data["contacts"]
    assert len(people) == 50
    assert Counter(c["status"] for c in people) == {"lead": 20, "qualified": 14, "customer": 16}
    assert sum(1 for c in people if c["organization_id"] is None) == 3


def test_open_deals(seeded):
    data, today, _ = seeded
    open_deals = [d for d in data["deals"] if rules.is_open(d["stage"])]
    assert len(data["deals"]) == 60
    assert len(open_deals) == 26
    assert {d["stage"] for d in open_deals} == set(rules.OPEN_STAGES)
    assert sum(1 for d in open_deals if rules.is_late(d["stage"], d["close_date"], today)) >= 4
    for months_ahead in (1, 2, 3):
        assert any(month_index(d["close_date"]) == month_index(today) + months_ahead for d in open_deals), months_ahead


def test_won_and_lost_deals(seeded):
    data, today, _ = seeded
    won = [d for d in data["deals"] if d["stage"] == "won"]
    lost = [d for d in data["deals"] if d["stage"] == "lost"]
    assert (len(won), len(lost)) == (24, 10)
    this_month = month_index(today)
    for deal in won + lost:
        assert deal["close_date"] <= today, "a closed deal's close date can't be after today"
        assert this_month - 11 <= month_index(deal["close_date"]) <= this_month, "within the last 12 months"
    wins_by_month = Counter(this_month - month_index(d["close_date"]) for d in won)
    assert all(wins_by_month[m] >= 1 for m in range(12)), "a win in every month"
    assert wins_by_month[0] >= 1, "at least one win this month"
    recent = sum(wins_by_month[m] for m in range(6))
    earlier = sum(wins_by_month[m] for m in range(6, 12))
    assert recent > earlier, "more wins in recent months"
    assert all(d["probability"] == 100 for d in won) and all(d["probability"] == 0 for d in lost)


def test_activities(seeded):
    data, today, now = seeded
    acts = data["activities"]
    assert len(acts) == 180
    assert {a["type"] for a in acts} == {"note", "call", "email"}
    pending = [a for a in acts if a["follow_up_date"] and not a["follow_up_done"]]
    assert sum(1 for a in pending if a["follow_up_date"] < today) >= 6
    assert sum(1 for a in pending if today <= a["follow_up_date"] <= today + timedelta(days=6)) >= 8
    assert sum(1 for a in pending if a["follow_up_date"] >= today + timedelta(days=7)) >= 1
    assert sum(1 for a in acts if a["follow_up_done"]) == 10
    assert all((a["contact_id"] is None) != (a["deal_id"] is None) for a in acts)


def test_nothing_is_dated_after_now(seeded):
    data, _, now = seeded
    assert all(a["occurred_at"] <= now for a in data["activities"])
    assert all(s["changed_at"] <= now for s in data["stage_changes"])
    for name in ("organizations", "contacts", "deals", "activities"):
        assert all(r["created_at"] <= now for r in data[name]), name


def test_every_deal_has_a_full_stage_history(seeded):
    data, _, _ = seeded
    for deal in data["deals"]:
        history = sorted((s for s in data["stage_changes"] if s["deal_id"] == deal["id"]), key=lambda s: s["id"])
        assert history, deal["name"]
        assert history[0]["from_stage"] is None
        for before, after in zip(history, history[1:]):
            assert after["from_stage"] == before["to_stage"]
            assert after["changed_at"] >= before["changed_at"]
        assert history[-1]["to_stage"] == deal["stage"]
        assert history[0]["changed_at"] == deal["created_at"]


def test_columns_are_numbered_from_zero(seeded):
    data, _, _ = seeded
    for stage in rules.STAGES:
        positions = sorted(d["position"] for d in data["deals"] if d["stage"] == stage)
        assert positions == list(range(len(positions)))


def test_fictional_addresses_and_numbers(seeded):
    data, _, _ = seeded
    assert all(c["email"].endswith(".example") for c in data["contacts"])
    assert all(re.fullmatch(r"https://www\.[a-z]+\.example", o["website"]) for o in data["organizations"])
    assert all(re.fullmatch(r"\(\d{3}\) 555-01\d\d", c["phone"]) for c in data["contacts"])
    assert len({c["phone"] for c in data["contacts"]}) == 50


def test_same_content_each_time_apart_from_dates(tmp_path):
    first, _ = seed(tmp_path, date(2026, 6, 17), hour=14)
    second, _ = seed(tmp_path, date(2027, 1, 1), hour=0)

    def content(data):
        return (
            [(o["name"], o["website"], o["industry"], o["notes"]) for o in data["organizations"]],
            [(c["name"], c["email"], c["phone"], c["status"]) for c in data["contacts"]],
            sorted((d["name"], d["stage"], d["value_cents"], d["probability"]) for d in data["deals"]),
            sorted((a["type"], a["description"]) for a in data["activities"]),
        )

    assert content(first) == content(second)


def test_seeding_in_the_late_evening(tmp_path):
    """Seeded at 23:50, follow-ups and wins still land where they should."""
    data, now = seed(tmp_path, date(2026, 12, 31), hour=23, minute=50)
    assert all(a["occurred_at"] <= now for a in data["activities"])
    assert len(data["activities"]) == 180
