"""Fills a test database to the Q1 sizes: 1,000 contacts, 500 deals and 5,000 activities.

Run by stress.spec.ts: uv run --no-sync python e2e/fill_stress.py <database file>
"""

import random
import sys
from datetime import date, timedelta
from pathlib import Path

from accountable import db, rules
from accountable.tables import activities, contacts, deals, organizations, stage_changes, utcnow


def main(path: str) -> None:
    rng = random.Random(7)
    engine = db.make_engine(Path(path))
    today = date.today()
    now = utcnow()
    with db.write(engine) as conn:
        db.wipe(conn)
        org_ids = [
            db.insert_one(
                conn,
                organizations.insert().values(
                    name=f"Stress Org {i:03d}", industry=rng.choice(["Retail", "Software", "Finance"])
                ),
            )
            for i in range(120)
        ]
        contact_rows = [
            {
                "name": f"Contact {i:04d} {rng.choice(['Lopez', 'Okafor', 'Müller', 'Fernández', 'Kim'])}",
                "email": f"contact{i}@stress.example",
                "phone": f"(555) 01{i % 100:02d}",
                "organization_id": rng.choice(org_ids) if i % 10 else None,
                "status": rng.choice(rules.STATUSES),
            }
            for i in range(1000)
        ]
        conn.execute(contacts.insert(), contact_rows)
        contact_ids = [row.id for row in conn.execute(contacts.select().with_only_columns(contacts.c.id))]

        positions = {stage: 0 for stage in rules.STAGES}
        deal_rows = []
        for i in range(500):
            stage = rules.STAGES[i % len(rules.STAGES)]
            closed = stage in rules.CLOSED_STAGES
            deal_rows.append(
                {
                    "name": f"Stress deal {i:03d}",
                    "organization_id": rng.choice(org_ids),
                    "main_contact_id": rng.choice(contact_ids),
                    "stage": stage,
                    "value_cents": rng.randrange(5_000, 200_000) * 100,
                    "probability": rules.USUAL_PROBABILITY[stage],
                    "close_date": today - timedelta(days=rng.randrange(0, 330))
                    if closed
                    else today + timedelta(days=rng.randrange(-20, 120)),
                    "position": positions[stage],
                    "created_at": now - timedelta(days=rng.randrange(1, 340)),
                }
            )
            positions[stage] += 1
        conn.execute(deals.insert(), deal_rows)
        deal_list = list(conn.execute(deals.select().with_only_columns(deals.c.id, deals.c.stage, deals.c.created_at)))
        conn.execute(
            stage_changes.insert(),
            [{"deal_id": d.id, "from_stage": None, "to_stage": d.stage, "changed_at": d.created_at} for d in deal_list],
        )

        activity_rows = []
        for i in range(5000):
            on_deal = i % 3 == 0
            follow_up = today + timedelta(days=rng.randrange(-30, 30)) if i % 8 == 0 else None
            activity_rows.append(
                {
                    "type": rng.choice(rules.ACTIVITY_TYPES),
                    "contact_id": None if on_deal else rng.choice(contact_ids),
                    "deal_id": rng.choice(deal_list).id if on_deal else None,
                    "description": f"Stress activity {i}",
                    "occurred_at": now - timedelta(minutes=rng.randrange(10, 60 * 24 * 300)),
                    "follow_up_date": follow_up,
                    "follow_up_done": follow_up is not None and i % 16 == 0,
                }
            )
        conn.execute(activities.insert(), activity_rows)
    engine.dispose()


if __name__ == "__main__":
    main(sys.argv[1])
