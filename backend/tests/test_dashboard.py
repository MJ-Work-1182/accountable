"""The dashboard's figures, series, band, follow-ups and recent activity, with known answers."""

from datetime import UTC, date, datetime, timedelta

from conftest import NOW, TODAY, add_activity, add_contact, add_deal, add_org, add_stage_change

from accountable import dashboard


def test_nothing_divides_by_zero_on_an_empty_database(client):
    data = client.get("/api/dashboard").json()
    assert data["figures"] == {
        "revenue_won": {"value": 0, "this_month": 0},
        "deals_won": {"count": 0, "this_month": 0},
        "open_pipeline": {"value": 0, "count": 0},
        "expected": {"value": 0, "share": None},
    }
    assert data["best_month"] is None
    assert len(data["months"]) == 12 and all(m["revenue"] == 0 for m in data["months"])
    assert data["funnel"]["win_rate"] is None
    assert data["follow_ups"] == {"overdue": [], "upcoming": [], "later": []}
    assert data["recent"] == []
    assert data["summary"] == {"overdue_follow_ups": 0, "late_deals": 0}


def test_figures_and_notes(conn):
    org = add_org(conn)
    add_deal(conn, org, stage="won", value_cents=1_000_000, close_date=date(2026, 6, 3))
    add_deal(conn, org, stage="won", value_cents=500_000, close_date=date(2026, 2, 10))
    add_deal(conn, org, stage="won", value_cents=900_000, close_date=date(2025, 6, 30))  # outside the window
    add_deal(conn, org, stage="lost", value_cents=700_000, close_date=date(2026, 6, 1))
    add_deal(conn, org, stage="proposal", value_cents=3_600_000, probability=50)
    add_deal(conn, org, stage="new", value_cents=1_234_5, probability=10)
    series = dashboard.months(conn, TODAY)
    figures = dashboard.figures(conn, series)
    assert figures["revenue_won"] == {"value": 1_500_000, "this_month": 1_000_000}
    assert figures["deals_won"] == {"count": 2, "this_month": 1}
    assert figures["open_pipeline"] == {"value": 3_612_345, "count": 2}
    assert figures["expected"]["value"] == 1_800_000 + 1_235
    assert figures["expected"]["share"] == 50


def test_monthly_series_with_zero_months_and_boundaries(conn):
    org = add_org(conn)
    add_deal(conn, org, stage="won", value_cents=100, close_date=date(2025, 7, 1))  # first day of the window
    add_deal(conn, org, stage="won", value_cents=200, close_date=date(2026, 5, 31))
    add_deal(conn, org, stage="won", value_cents=300, close_date=date(2026, 6, 1))
    add_deal(conn, org, stage="lost", value_cents=400, close_date=date(2026, 6, 17))
    series = dashboard.months(conn, TODAY)
    assert [m["month"] for m in series] == [f"2025-{m:02d}" for m in range(7, 13)] + [f"2026-{m:02d}" for m in range(1, 7)]
    assert [m["label"] for m in series][:2] == ["Jul", "Aug"]
    assert [m["revenue"] for m in series] == [100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 200, 300]
    assert [m["lost"] for m in series][-1] == 1
    assert [m["current"] for m in series] == [False] * 11 + [True]
    assert dashboard.best_month(series) == {"month": "2026-06", "label": "Jun", "revenue": 300}


def test_series_across_a_year_end(conn):
    org = add_org(conn)
    add_deal(conn, org, stage="won", value_cents=100, close_date=date(2026, 1, 15))
    series = dashboard.months(conn, date(2026, 1, 2))
    assert series[0]["month"] == "2025-02" and series[-1]["month"] == "2026-01"
    assert series[-1]["revenue"] == 100


def test_a_won_deal_counts_in_the_month_of_its_close_date_even_after_an_edit(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    deal = new_deal(client, org["id"], stage="negotiation", value=1000, close_date="2026-08-01")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    months = client.get("/api/dashboard").json()["months"]
    assert months[-1]["revenue"] == 1000 and months[-1]["won"] == 1
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-04-20"})  # backdated
    months = {m["month"]: m for m in client.get("/api/dashboard").json()["months"]}
    assert months["2026-06"]["revenue"] == 0
    assert months["2026-04"]["revenue"] == 1000


def test_a_reopened_deal_leaves_revenue(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    deal = new_deal(client, org["id"], stage="won", value=1000, close_date="2026-06-01")
    assert client.get("/api/dashboard").json()["figures"]["revenue_won"]["value"] == 1000
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "index": 0})
    data = client.get("/api/dashboard").json()
    assert data["figures"]["revenue_won"]["value"] == 0
    assert data["figures"]["open_pipeline"] == {"value": 1000, "count": 1}
    assert data["summary"]["late_deals"] == 1, "its close date is in the past"


def test_band(conn):
    org = add_org(conn)
    add_deal(conn, org, stage="new", value_cents=1000)
    add_deal(conn, org, stage="new", value_cents=3000)
    add_deal(conn, org, stage="negotiation", value_cents=2000)
    add_deal(conn, org, stage="won", value_cents=9000)
    assert dashboard.band(conn) == [
        {"stage": "new", "value": 4000, "count": 2, "expected": 400},
        {"stage": "qualified", "value": 0, "count": 0, "expected": 0},
        {"stage": "proposal", "value": 0, "count": 0, "expected": 0},
        {"stage": "negotiation", "value": 2000, "count": 1, "expected": 1500},
    ]


def test_follow_ups_grouped_and_ordered(conn):
    org = add_org(conn)
    contact = add_contact(conn, organization_id=org)
    deal = add_deal(conn, org)
    day = lambda n: TODAY + timedelta(days=n)  # noqa: E731
    add_activity(conn, contact_id=contact, description="Overdue newer", follow_up_date=day(-1))
    add_activity(conn, deal_id=deal, description="Overdue oldest", follow_up_date=day(-9))
    add_activity(conn, contact_id=contact, description="Today", follow_up_date=day(0))
    add_activity(conn, contact_id=contact, description="Sixth day", follow_up_date=day(6))
    add_activity(conn, contact_id=contact, description="In a week", follow_up_date=day(7))
    add_activity(conn, deal_id=deal, description="Tomorrow", follow_up_date=day(1))
    add_activity(conn, contact_id=contact, description="Later on", follow_up_date=day(20))
    add_activity(conn, contact_id=contact, description="Soonest later", follow_up_date=day(8))
    add_activity(conn, contact_id=contact, description="Done", follow_up_date=day(-3), follow_up_done=True)
    add_activity(conn, contact_id=contact, description="No follow-up")
    groups = dashboard.follow_ups(conn, TODAY)
    assert [f["description"] for f in groups["overdue"]] == ["Overdue oldest", "Overdue newer"]
    # The next 7 days are today and the 6 after it, so a week from today is later.
    assert [f["description"] for f in groups["upcoming"]] == ["Today", "Tomorrow", "Sixth day"]
    assert [f["description"] for f in groups["later"]] == ["In a week", "Soonest later", "Later on"]
    assert groups["overdue"][0]["deal"] == {"id": deal, "name": "Website redesign"}
    assert groups["overdue"][1]["contact"] == {"id": contact, "name": "Maria Lopez"}


def test_summary_counts(client, conn_for):
    from conftest import new_deal, new_org

    org = new_org(client)
    new_deal(client, org["id"], close_date="2026-06-16")
    new_deal(client, org["id"], close_date="2026-06-17")  # due today isn't late
    new_deal(client, org["id"], stage="won", close_date="2026-06-01")
    with conn_for(client) as conn:
        add_activity(conn, deal_id=1, follow_up_date=TODAY - timedelta(days=2))
    assert client.get("/api/dashboard").json()["summary"] == {"overdue_follow_ups": 1, "late_deals": 1}


def test_recent_activity_is_the_newest_10_without_future_entries(conn):
    org = add_org(conn)
    contact = add_contact(conn, organization_id=org)
    deal = add_deal(conn, org)
    for i in range(12):
        add_activity(conn, contact_id=contact, description=f"Past {i}", occurred_at=NOW - timedelta(hours=12 - i))
    add_activity(conn, contact_id=contact, description="Planned call", occurred_at=NOW + timedelta(days=2))
    add_stage_change(conn, deal, "new", "qualified", NOW - timedelta(minutes=30))
    recent = dashboard.dashboard(conn, TODAY, NOW, UTC)["recent"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert recent[0]["deal"] == {"id": deal, "name": "Website redesign"}
    assert [e["description"] for e in recent[1:4]] == ["Past 11", "Past 10", "Past 9"]
    assert all(e["description"] != "Planned call" for e in recent)
    assert recent[1]["contact"] == {"id": contact, "name": "Maria Lopez"}


def test_sample_data_dashboard_is_quick(seeded_client):
    import time

    seeded_client.get("/api/dashboard")
    started = time.perf_counter()
    response = seeded_client.get("/api/dashboard")
    assert response.status_code == 200
    assert (time.perf_counter() - started) < 0.3
    data = response.json()
    assert data["summary"]["overdue_follow_ups"] >= 6
    assert data["figures"]["deals_won"]["count"] == 24


def test_dates_near_midnight_use_the_given_today(conn):
    """Overdue is about plain dates, so the time of day doesn't matter."""
    org = add_org(conn)
    contact = add_contact(conn, organization_id=org)
    add_activity(conn, contact_id=contact, follow_up_date=date(2026, 6, 16), occurred_at=datetime(2026, 6, 16, 23, 59))
    assert len(dashboard.follow_ups(conn, date(2026, 6, 16))["upcoming"]) == 1
    assert len(dashboard.follow_ups(conn, date(2026, 6, 17))["overdue"]) == 1
