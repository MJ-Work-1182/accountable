"""Everything on the dashboard, worked out from the rows in Python so the queries stay plain.

Every function takes today (and now and the time zone where they matter) as arguments.
"""

from collections import defaultdict
from datetime import UTC, date, datetime, time, timedelta, tzinfo

from sqlalchemy import Connection, select

from accountable import rules, timeline
from accountable.tables import activities, contacts, deals, stage_changes

FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
UPCOMING_DAYS = 7


def percent(part: int, whole: int) -> int | None:
    """A whole-number percentage, rounded half up. None when there's nothing to divide by."""
    if whole <= 0:
        return None
    return (part * 200 + whole) // (whole * 2)


def month_key(day: date) -> int:
    return day.year * 12 + day.month - 1


def window_start(today: date) -> date:
    """The first day of the 12-month window: the current month and the 11 before it."""
    index = month_key(today) - 11
    return date(index // 12, index % 12 + 1, 1)


def utc_start_of(day: date, zone: tzinfo) -> datetime:
    """Midnight at the start of `day` in `zone`, as a UTC time without a zone, to compare with
    stored times."""
    return datetime.combine(day, time.min, tzinfo=zone).astimezone(UTC).replace(tzinfo=None)


def months(conn: Connection, today: date) -> list[dict]:
    """Revenue won, deals won and deals lost for each of the last 12 months, oldest first."""
    start = window_start(today)
    current = month_key(today)
    series = {current - 11 + i: {"revenue": 0, "won": 0, "lost": 0} for i in range(12)}
    rows = conn.execute(
        select(deals.c.stage, deals.c.value_cents, deals.c.close_date).where(
            deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date >= start
        )
    )
    for row in rows:
        key = month_key(row.close_date)
        if key not in series:
            continue  # dated after this month
        if row.stage == "won":
            series[key]["revenue"] += row.value_cents
            series[key]["won"] += 1
        else:
            series[key]["lost"] += 1
    return [
        {
            "month": f"{key // 12}-{key % 12 + 1:02d}",
            "label": MONTH_LABELS[key % 12],
            "year": key // 12,
            "current": key == current,
            **values,
        }
        for key, values in sorted(series.items())
    ]


def figures(conn: Connection, series: list[dict]) -> dict:
    open_rows = conn.execute(
        select(deals.c.value_cents, deals.c.probability).where(deals.c.stage.in_(rules.OPEN_STAGES))
    ).all()
    open_value = sum(r.value_cents for r in open_rows)
    expected = sum(rules.expected_cents(r.value_cents, r.probability) for r in open_rows)
    return {
        "revenue_won": {"value": sum(m["revenue"] for m in series), "this_month": series[-1]["revenue"]},
        "deals_won": {"count": sum(m["won"] for m in series), "this_month": series[-1]["won"]},
        "open_pipeline": {"value": open_value, "count": len(open_rows)},
        "expected": {"value": expected, "share": percent(expected, open_value)},
    }


def best_month(series: list[dict]) -> dict | None:
    best = max(series, key=lambda m: (m["revenue"], m["month"]))
    return {"month": best["month"], "label": best["label"], "revenue": best["revenue"]} if best["revenue"] > 0 else None


def band(conn: Connection) -> list[dict]:
    """The value sitting in each open stage now."""
    totals = {stage: {"value": 0, "count": 0, "expected": 0} for stage in rules.OPEN_STAGES}
    for row in conn.execute(
        select(deals.c.stage, deals.c.value_cents, deals.c.probability).where(deals.c.stage.in_(rules.OPEN_STAGES))
    ):
        totals[row.stage]["value"] += row.value_cents
        totals[row.stage]["count"] += 1
        totals[row.stage]["expected"] += rules.expected_cents(row.value_cents, row.probability)
    return [{"stage": stage, **sums} for stage, sums in totals.items()]


def furthest_stage(history: list[str]) -> int | None:
    """The furthest funnel stage a deal has been in, from its stage history.

    Won counts as reaching every stage. A lost deal counts up to the furthest open stage it
    reached. Skipped stages are counted, and moving back doesn't remove a stage.
    """
    reached = [FUNNEL_STAGES.index(stage) for stage in history if stage in FUNNEL_STAGES]
    return max(reached) if reached else None


def funnel(conn: Connection, today: date, zone: tzinfo) -> dict:
    """How much value reached each stage, for deals created in the last 12 months (H6).

    The window starts at midnight in `zone` on its first day. Creation times are stored in
    UTC, so that midnight is turned into UTC before comparing.
    """
    start = utc_start_of(window_start(today), zone)
    created = {
        row.id: row.value_cents
        for row in conn.execute(
            select(deals.c.id, deals.c.value_cents, deals.c.created_at).where(deals.c.created_at >= start)
        )
    }
    histories: dict[int, list[str]] = defaultdict(list)
    if created:
        for row in conn.execute(
            select(stage_changes.c.deal_id, stage_changes.c.to_stage).where(stage_changes.c.deal_id.in_(list(created)))
        ):
            histories[row.deal_id].append(row.to_stage)

    values = [0] * len(FUNNEL_STAGES)
    counts = [0] * len(FUNNEL_STAGES)
    for deal_id, value in created.items():
        furthest = furthest_stage(histories[deal_id])
        if furthest is None:
            continue
        for i in range(furthest + 1):
            values[i] += value
            counts[i] += 1

    steps = []
    for i in range(len(FUNNEL_STAGES) - 1):
        steps.append(
            {
                "from_stage": FUNNEL_STAGES[i],
                "to_stage": FUNNEL_STAGES[i + 1],
                "share": percent(values[i + 1], values[i]),
                "dropped": values[i] - values[i + 1],
            }
        )
    shares = [(s["share"], i) for i, s in enumerate(steps) if s["share"] is not None]
    weakest = min(shares)[1] if shares else None
    return {
        "stages": [{"stage": s, "value": values[i], "count": counts[i]} for i, s in enumerate(FUNNEL_STAGES)],
        "steps": steps,
        "weakest": weakest,
        "win_rate": percent(values[-1], values[0]),
    }


def follow_ups(conn: Connection, today: date) -> dict:
    """Open follow-ups: overdue oldest first, the next 7 days soonest first, then later ones."""
    rows = conn.execute(
        select(activities, deals.c.name.label("deal_name"), contacts.c.name.label("contact_name"))
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .where(activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    )
    groups: dict[str, list[dict]] = {"overdue": [], "upcoming": [], "later": []}
    # The next 7 days are today and the 6 after it.
    after_upcoming = today + timedelta(days=UPCOMING_DAYS)
    for row in rows:
        item = {
            "id": row.id,
            "type": row.type,
            "description": row.description,
            "follow_up_date": row.follow_up_date.isoformat(),
            "deal": {"id": row.deal_id, "name": row.deal_name} if row.deal_id else None,
            "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id else None,
        }
        if row.follow_up_date < today:
            groups["overdue"].append(item)
        elif row.follow_up_date < after_upcoming:
            groups["upcoming"].append(item)
        else:
            groups["later"].append(item)
    return groups


def late_deal_count(conn: Connection, today: date) -> int:
    rows = conn.execute(select(deals.c.id).where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today))
    return len(rows.all())


def dashboard(conn: Connection, today: date, now: datetime, zone: tzinfo) -> dict:
    series = months(conn, today)
    groups = follow_ups(conn, today)
    return {
        "today": today.isoformat(),
        "summary": {"overdue_follow_ups": len(groups["overdue"]), "late_deals": late_deal_count(conn, today)},
        "figures": figures(conn, series),
        "months": series,
        "best_month": best_month(series),
        "band": band(conn),
        "funnel": funnel(conn, today, zone),
        "follow_ups": groups,
        "recent": timeline.recent_entries(conn, now, 10),
    }
