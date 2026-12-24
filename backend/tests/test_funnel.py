"""H6: value that reached each stage, from stage history only, with known answers."""

from datetime import UTC, date, datetime, timedelta, timezone

from conftest import add_deal, add_org, add_stage_change

from accountable import dashboard

TODAY = date(2026, 6, 17)
RECENT = datetime(2026, 3, 1, 10)


def deal_with_history(conn, org, stages, value_dollars, created=RECENT):
    """A deal whose history visits `stages` in order, ending in the last one."""
    deal_id = add_deal(
        conn, org, name="/".join(stages), stage=stages[-1], value_cents=value_dollars * 100, created_at=created
    )
    previous = None
    for i, stage in enumerate(stages):
        add_stage_change(conn, deal_id, previous, stage, created.replace(day=1 + i))
        previous = stage
    return deal_id


def values(result):
    return [s["value"] // 100 for s in result["stages"]]


def test_an_empty_funnel(conn):
    result = dashboard.funnel(conn, TODAY, UTC)
    assert values(result) == [0, 0, 0, 0, 0]
    assert [s["share"] for s in result["steps"]] == [None, None, None, None]
    assert (result["weakest"], result["win_rate"]) == (None, None)


def test_a_won_deal_counts_at_every_stage(conn):
    deal_with_history(conn, add_org(conn), ["new", "qualified", "proposal", "negotiation", "won"], 100)
    result = dashboard.funnel(conn, TODAY, UTC)
    assert values(result) == [100, 100, 100, 100, 100]
    assert result["win_rate"] == 100


def test_a_skipped_stage_still_counts(conn):
    deal_with_history(conn, add_org(conn), ["new", "negotiation"], 100)
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [100, 100, 100, 100, 0]


def test_moving_back_doesnt_remove_a_stage(conn):
    deal_with_history(conn, add_org(conn), ["new", "qualified", "proposal", "qualified"], 100)
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [100, 100, 100, 0, 0]


def test_a_lost_deal_counts_up_to_the_furthest_open_stage(conn):
    deal_with_history(conn, add_org(conn), ["new", "qualified", "proposal", "lost"], 100)
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [100, 100, 100, 0, 0]


def test_a_deal_created_at_won_counts_everywhere_and_one_created_at_lost_nowhere(conn):
    org = add_org(conn)
    deal_with_history(conn, org, ["won"], 50)
    deal_with_history(conn, org, ["lost"], 70)
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [50, 50, 50, 50, 50]


def test_a_deal_created_more_than_12_months_ago_is_left_out(conn):
    org = add_org(conn)
    deal_with_history(conn, org, ["new", "won"], 100, created=datetime(2025, 6, 30, 10))
    deal_with_history(conn, org, ["new", "won"], 40, created=datetime(2025, 7, 1, 10))  # first day of the window
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [40, 40, 40, 40, 40]


def test_the_window_starts_at_local_midnight(conn):
    """Creation times are stored in UTC, and the window starts at local midnight on 1 Jul 2025."""
    new_york = timezone(timedelta(hours=-5))
    sydney = timezone(timedelta(hours=10))
    assert dashboard.utc_start_of(date(2025, 7, 1), new_york) == datetime(2025, 7, 1, 5, 0)
    assert dashboard.utc_start_of(date(2025, 7, 1), sydney) == datetime(2025, 6, 30, 14, 0)

    org = add_org(conn)
    # 03:00 UTC on 1 Jul is still 30 Jun in New York, so it's outside the window there.
    deal_with_history(conn, org, ["new"], 100, created=datetime(2025, 7, 1, 3))
    # 20:00 UTC on 30 Jun is already 1 Jul in Sydney, so it's inside the window there.
    deal_with_history(conn, org, ["new"], 40, created=datetime(2025, 6, 30, 20))
    assert values(dashboard.funnel(conn, TODAY, new_york)) == [0, 0, 0, 0, 0]
    assert values(dashboard.funnel(conn, TODAY, sydney)) == [140, 0, 0, 0, 0]
    assert values(dashboard.funnel(conn, TODAY, UTC)) == [100, 0, 0, 0, 0]


def test_shares_dropped_value_weakest_step_and_win_rate(conn):
    org = add_org(conn)
    deal_with_history(conn, org, ["new", "qualified", "proposal", "negotiation", "won"], 300)
    deal_with_history(conn, org, ["new", "qualified", "proposal", "negotiation", "lost"], 200)
    deal_with_history(conn, org, ["new", "qualified", "proposal"], 100)
    deal_with_history(conn, org, ["new", "qualified"], 250)
    deal_with_history(conn, org, ["new"], 150)
    result = dashboard.funnel(conn, TODAY, UTC)
    assert values(result) == [1000, 850, 600, 500, 300]
    assert [s["share"] for s in result["steps"]] == [85, 71, 83, 60]
    assert [s["dropped"] // 100 for s in result["steps"]] == [150, 250, 100, 200]
    assert result["weakest"] == 3
    assert result["win_rate"] == 30
    assert [s["count"] for s in result["stages"]] == [5, 4, 3, 2, 1]


def test_a_step_from_an_empty_stage_has_no_share(conn):
    deal_with_history(conn, add_org(conn), ["new", "qualified", "lost"], 100)
    result = dashboard.funnel(conn, TODAY, UTC)
    assert [s["share"] for s in result["steps"]] == [100, 0, None, None]
    assert result["weakest"] == 1
    assert result["win_rate"] == 0


def test_this_computers_zone_follows_its_summer_time_rules():
    """The zone `deps` hands down gives this computer's offset for each date, winter and summer."""
    from accountable.deps import get_zone

    zone = get_zone()
    for day in (date(2026, 1, 15), date(2026, 7, 15)):
        midnight = datetime.combine(day, datetime.min.time())
        assert zone.utcoffset(midnight) == midnight.astimezone().utcoffset()
        assert dashboard.utc_start_of(day, zone) == midnight.astimezone(UTC).replace(tzinfo=None)


def test_the_dashboard_uses_the_zone_it_is_given(client, conn_for):
    """The route takes the time zone from `deps`, so it can later be each user's."""
    from accountable.deps import get_zone
    from accountable.main import app

    with conn_for(client) as conn:
        org = add_org(conn)
        # 20:00 UTC on 30 Jun 2025 is already 1 Jul, the window's first day, in Sydney.
        deal_with_history(conn, org, ["new"], 40, created=datetime(2025, 6, 30, 20))
    assert client.get("/api/dashboard").json()["funnel"]["stages"][0]["value"] == 0
    app.dependency_overrides[get_zone] = lambda: timezone(timedelta(hours=10))
    assert client.get("/api/dashboard").json()["funnel"]["stages"][0]["value"] == 40
