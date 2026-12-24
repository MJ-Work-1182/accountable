"""Commands for `npm run seed`: `counts` shows what's there, `seed --yes` resets to the sample data.

Run with `uv run python -m accountable.cli`.
"""

import argparse
import json
import sys

from sqlalchemy import func, select

from accountable import db, deps, sample_data
from accountable.tables import activities, contacts, deals, organizations


def fill(conn) -> None:
    """Fills an empty database with the sample data, dated from today."""
    sample_data.insert(conn, deps.local_today(), deps.get_now())


def counts() -> dict[str, int]:
    path = db.database_path()
    if not path.exists():
        return {"organizations": 0, "contacts": 0, "deals": 0, "activities": 0, "exists": 0}
    engine = db.make_engine(path)
    try:
        with db.read(engine) as conn:
            result = {
                name: conn.execute(select(func.count()).select_from(table)).scalar_one()
                for name, table in [
                    ("organizations", organizations),
                    ("contacts", contacts),
                    ("deals", deals),
                    ("activities", activities),
                ]
            }
    finally:
        engine.dispose()
    return {**result, "exists": 1}


def seed() -> None:
    """Deletes every row and inserts the sample data in one transaction.

    The file and tables stay in place, so this is safe while the app is running.
    """
    path = db.database_path()
    if not path.exists():
        db.open_database(path, fill).dispose()
        return
    engine = db.open_database(path, fill)
    try:
        with db.write(engine) as conn:
            db.wipe(conn)
            fill(conn)
    finally:
        engine.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="accountable.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("counts", help="print how many of each record there are, as JSON")
    seed_parser = commands.add_parser("seed", help="reset to the sample data")
    seed_parser.add_argument("--yes", action="store_true", help="confirm that every record will be replaced")
    args = parser.parse_args(argv)

    if args.command == "counts":
        print(json.dumps(counts()))
        return 0
    if not args.yes:
        print("Nothing was changed. Add --yes to replace every record with the sample data.", file=sys.stderr)
        return 2
    seed()
    print("Reset to the sample data.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
