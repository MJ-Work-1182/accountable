"""Fictional sample records (M3), with every date worked out from the day of seeding (M2).

The content is the same every time; only the dates move. Emails and websites use the
reserved `.example` domain, and phone numbers the 555-01xx range set aside for fiction (M5).
"""

import calendar
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection

from accountable import db
from accountable.rules import USUAL_PROBABILITY
from accountable.tables import activities, contacts, deals, organizations, stage_changes

# name, domain, industry, notes
ORGANIZATIONS = [
    (
        "Northwind Traders",
        "northwind",
        "Retail",
        "Twelve stores across the Midwest. Buying decisions go through the operations team.",
    ),
    (
        "Harbor & Pine Logistics",
        "harborpine",
        "Logistics",
        "Regional freight and warehousing. Renewal talks start each spring.",
    ),
    (
        "Brightline Software",
        "brightline",
        "Software",
        "Fast-growing SaaS company. Prefers short contracts with monthly billing.",
    ),
    (
        "Cedar Valley Health",
        "cedarvalley",
        "Healthcare",
        "Three clinics. Anything touching patient data needs their compliance lead.",
    ),
    ("Ironwood Manufacturing", "ironwood", "Manufacturing", "Makes industrial pumps. Long sales cycles, large orders."),
    (
        "Summit Ridge Capital",
        "summitridge",
        "Finance",
        "Wealth management firm. Very particular about security reviews.",
    ),
    ("Lakeshore Academy", "lakeshore", "Education", "Private school, budget set in June for the following year."),
    ("Bluefin Analytics", "bluefin", "Software", "Data consultancy. Often brings us into their client projects."),
    (
        "Oakmont Medical Group",
        "oakmont",
        "Healthcare",
        "Group of specialist practices. Slow to decide but loyal once signed.",
    ),
    ("Redwood Freight", "redwoodfreight", "Logistics", "Long-haul trucking. Owner-run, decisions are quick."),
    ("Copperleaf Home", "copperleaf", "Retail", "Homeware retailer moving more of its sales online."),
    ("Granite Peak Bank", "granitepeak", "Finance", "Community bank with eight branches."),
    ("Maple Street Learning", "maplestreet", "Education", "Tutoring centers and an online course catalogue."),
    ("Fairway Components", "fairway", "Manufacturing", "Supplies parts to the automotive industry."),
    ("Silverline Cloud", "silverline", "Software", None),
    ("Westbrook Outfitters", "westbrook", "Retail", "Outdoor gear, two flagship stores and a busy web shop."),
]

# name, organization index (None for no organization), job title, status
CONTACTS = [
    ("Maria Lopez", 0, "Head of Operations", "customer"),
    ("Daniel Okafor", 0, "IT Manager", "qualified"),
    ("Priya Raman", 1, "Chief Operating Officer", "customer"),
    ("Tom Becker", 1, "Warehouse Director", "lead"),
    ("Hannah Kim", 2, "VP of Engineering", "customer"),
    ("Lucas Moreau", 2, "Product Manager", "qualified"),
    ("Grace Adeyemi", 3, "Practice Manager", "qualified"),
    ("Samuel Ortiz", 3, "Compliance Lead", "lead"),
    ("Erik Johansson", 4, "Plant Manager", "customer"),
    ("Aisha Rahman", 4, "Procurement Manager", "lead"),
    ("Oliver Grant", 5, "Managing Partner", "customer"),
    ("Chloe Tanaka", 5, "Head of IT Security", "qualified"),
    ("Rebecca Shaw", 6, "Bursar", "lead"),
    ("Michael Chen", 6, "Director of Technology", "qualified"),
    ("Nadia Petrova", 7, "Founder", "customer"),
    ("James Whitfield", 7, "Senior Consultant", "lead"),
    ("Fatima Al-Sayed", 8, "Operations Director", "customer"),
    ("Robert Hughes", 8, "Finance Manager", "lead"),
    ("Isabel Fernández", 9, "Owner", "customer"),
    ("Kwame Mensah", 9, "Fleet Manager", "lead"),
    ("Sophie Laurent", 10, "E-commerce Manager", "qualified"),
    ("Ben Carter", 10, "Store Operations Lead", "lead"),
    ("Laura Novak", 11, "Chief Information Officer", "customer"),
    ("Arjun Mehta", 11, "Branch Network Manager", "lead"),
    ("Emily Brooks", 12, "Head of Curriculum", "qualified"),
    ("Mateo Silva", 12, "Operations Manager", "lead"),
    ("Karen Walsh", 13, "Purchasing Director", "customer"),
    ("Yusuf Demir", 13, "Quality Manager", "lead"),
    ("Zoe Mitchell", 14, "CTO", "qualified"),
    ("Ravi Patel", 14, "Engineering Manager", "lead"),
    ("Anna Lindqvist", 15, "Marketing Director", "customer"),
    ("Marcus Reed", 15, "Head of Retail", "lead"),
    ("Julia Romano", 0, "Finance Director", "lead"),
    ("Kenji Watanabe", 2, "Head of Sales Ops", "qualified"),
    ("Olivia Bennett", 4, "Operations Analyst", "qualified"),
    ("Diego Herrera", 5, "Office Manager", "customer"),
    ("Mei Lin", 7, "Data Lead", "qualified"),
    ("Patrick O'Neill", 8, "IT Coordinator", "lead"),
    ("Sara Haddad", 10, "Head of Customer Service", "customer"),
    ("Thomas Wright", 11, "Head of Digital", "qualified"),
    ("Leah Goldberg", 13, "Plant Engineer", "lead"),
    ("Victor Nguyen", 14, "Finance Lead", "customer"),
    ("Amara Obi", 15, "E-commerce Lead", "qualified"),
    ("Henry Collins", 1, "Customer Service Manager", "lead"),
    ("Elena Popescu", 3, "Clinic Director", "customer"),
    ("Noah Fischer", 6, "IT Technician", "lead"),
    ("Camille Dubois", 12, "Director", "customer"),
    ("Alex Rivera", None, "Freelance Consultant", "lead"),
    ("Jordan Blake", None, "Independent Designer", "qualified"),
    ("Sam Taylor", None, "Sole Trader", "lead"),
]

# One name per deal, in the order the deals are listed below: 26 open, 24 won, 10 lost.
DEAL_NAMES = [
    # open
    "Store analytics pilot",
    "Data pipeline audit",
    "Branch kiosk rollout",
    "Plant floor tablets",
    "Fleet telematics pilot",
    "Gift card programme",
    "Tutor scheduling app",
    "Cloud cost review",
    "ERP rollout",
    "Online store relaunch",
    "Patient intake forms",
    "Classroom device refresh",
    "Sales ops dashboard",
    "Security review",
    "Customer service portal",
    "Route planning licences",
    "Telehealth add-on",
    "Loyalty app redesign",
    "Warehouse barcode upgrade",
    "Point-of-sale refresh",
    "Mobile banking refresh",
    "Supplier portal",
    "Annual support renewal",
    "Treasury reporting",
    "Course catalogue site",
    "Specialist referral system",
    # won
    "Shelf sensor trial",
    "Dock scheduling",
    "Production line sensors",
    "Release pipeline setup",
    "Returns process redesign",
    "Clinic scheduling suite",
    "Compliance archive",
    "Freight tracking API",
    "Web shop checkout",
    "Client reporting portal",
    "Quality inspection app",
    "Branch Wi-Fi upgrade",
    "Predictive maintenance",
    "Inventory sync",
    "Campus Wi-Fi survey",
    "Staff onboarding portal",
    "Lab results portal",
    "Exam results portal",
    "Payroll integration",
    "Cloud migration",
    "Cold-chain monitors",
    "Brand refresh",
    "Lab equipment tracking",
    "Click and collect",
    # lost
    "Learning platform",
    "Parts catalogue",
    "Kiosk network",
    "Data warehouse refresh",
    "Risk dashboard",
    "Tooling upgrade",
    "Outdoor display screens",
    "Fleet leasing tool",
    "Office network refresh",
    "Analytics training",
]

# Open deals: organization, main contact (None for none), stage, value in dollars,
# close date as ("days", n) from today or ("month", months ahead, day), history,
# and a hand-set probability where one was typed.
OPEN_DEALS = [
    (0, 0, "new", 24_000, ("month", 2, 12), "plain", None),
    (7, 14, "new", 48_000, ("month", 1, 20), "plain", None),
    (11, 22, "new", 62_000, ("month", 3, 8), "plain", None),
    (4, 9, "new", 31_500, ("days", 12), "plain", None),
    (9, 19, "new", 18_000, ("month", 2, 27), "plain", None),
    (15, None, "new", 15_000, ("month", 1, 5), "plain", None),
    (12, 25, "new", 27_000, ("month", 3, 18), "plain", None),
    (14, 29, "new", 42_000, ("days", 25), "plain", None),
    (4, 8, "qualified", 145_000, ("month", 2, 3), "plain", None),
    (10, 20, "qualified", 56_000, ("month", 1, 14), "plain", None),
    (8, 16, "qualified", 85_000, ("month", 3, 22), "from_qualified", None),
    (6, 13, "qualified", 22_000, ("days", -9), "plain", None),
    (2, 33, "qualified", 38_000, ("days", 30), "plain", None),
    (5, 11, "qualified", 47_500, ("month", 2, 16), "back", None),
    (1, 43, "qualified", 26_000, ("days", 5), "plain", None),
    (1, 2, "proposal", 72_000, ("month", 1, 9), "plain", None),
    (3, 6, "proposal", 36_000, ("days", -3), "plain", None),
    (15, 30, "proposal", 58_000, ("days", 20), "plain", 60),
    (7, 36, "proposal", 44_000, ("month", 2, 6), "skip", None),
    (10, 38, "proposal", 64_000, ("days", -15), "plain", None),
    (11, 39, "proposal", 19_500, ("month", 3, 1), "plain", None),
    (13, 26, "negotiation", 125_000, ("days", 9), "plain", None),
    (2, 4, "negotiation", 52_000, ("days", -21), "plain", None),
    (5, 10, "negotiation", 96_000, ("month", 1, 25), "plain", None),
    (6, None, "negotiation", 33_000, ("days", -40), "reopened", None),
    (8, 44, "negotiation", 68_000, ("month", 2, 20), "plain", 80),
]

# Won deals: organization, main contact, value in dollars, months ago, day of month, history.
# More wins in recent months, a win in every month, and three this month.
WON_DEALS = [
    (0, 0, 18_000, 11, 14, "plain"),
    (9, 18, 26_000, 10, 9, "skip"),
    (4, 8, 21_000, 9, 22, "plain"),
    (2, 4, 32_000, 8, 17, "from_qualified"),
    (10, 38, 29_000, 7, 6, "plain"),
    (3, 44, 47_000, 7, 24, "back"),
    (5, 35, 38_000, 6, 11, "plain"),
    (1, 2, 54_000, 6, 26, "plain"),
    (15, 30, 41_000, 5, 4, "skip"),
    (7, 14, 36_500, 5, 19, "plain"),
    (13, 26, 63_000, 4, 8, "plain"),
    (11, 22, 45_000, 4, 23, "from_qualified"),
    (4, 8, 98_000, 3, 5, "plain"),
    (0, 0, 52_000, 3, 15, "plain"),
    (6, 46, 34_000, 3, 27, "skip"),
    (2, 4, 76_000, 2, 3, "plain"),
    (8, 16, 28_500, 2, 12, "back"),
    (12, 46, 61_000, 2, 21, "plain"),
    (5, 10, 58_000, 1, 7, "plain"),
    (14, 41, 84_000, 1, 16, "plain"),
    (9, 18, 39_000, 1, 25, "from_qualified"),
    (1, 2, 48_000, 0, 1, "plain"),
    (3, 6, 42_000, 0, 4, "plain"),
    (10, 38, 66_000, 0, 9, "skip"),
]

# Lost deals: organization, main contact, value in dollars, months ago, day, stage it was lost from.
LOST_DEALS = [
    (12, 24, 22_000, 10, 18, "proposal"),
    (13, 27, 35_000, 8, 7, "qualified"),
    (0, 32, 41_000, 7, 15, "negotiation"),
    (7, 15, 19_000, 6, 3, "new"),
    (11, 23, 67_000, 5, 12, "proposal"),
    (4, 34, 28_000, 4, 20, "qualified"),
    (15, 31, 53_000, 3, 9, "negotiation"),
    (9, 19, 16_000, 2, 26, "proposal"),
    (5, None, 44_000, 1, 11, "qualified"),
    (2, 5, 31_000, 0, 2, "new"),
]

OPEN_PATHS = {
    "plain": lambda stage: ["new", "qualified", "proposal", "negotiation"][
        : ["new", "qualified", "proposal", "negotiation"].index(stage) + 1
    ],
    "from_qualified": lambda stage: ["qualified", "proposal", "negotiation"][
        : ["qualified", "proposal", "negotiation"].index(stage) + 1
    ],
    "skip": lambda stage: ["new", "qualified", stage],
    "back": lambda stage: (
        ["new", "qualified", "proposal", "qualified"]
        if stage == "qualified"
        else ["new", "qualified", "proposal", "qualified", stage]
    ),
    "reopened": lambda stage: ["new", "qualified", "proposal", "negotiation", "lost", "negotiation"],
}

WON_PATHS = {
    "plain": ["new", "qualified", "proposal", "negotiation", "won"],
    "from_qualified": ["qualified", "proposal", "negotiation", "won"],
    "skip": ["new", "qualified", "negotiation", "won"],
    "back": ["new", "qualified", "proposal", "qualified", "proposal", "negotiation", "won"],
}

LOST_PATHS = {
    "new": ["new", "lost"],
    "qualified": ["new", "qualified", "lost"],
    "proposal": ["new", "qualified", "proposal", "lost"],
    "negotiation": ["new", "qualified", "proposal", "negotiation", "lost"],
}

CALL_TEXTS = [
    "Called {first} to walk through pricing options",
    "Call with {first} about timelines and next steps",
    "Quick call with {first}, they asked for references",
    "Discussed scope with {first} on the phone",
    "Check-in call with {first}, all going well",
    "Called {first} about the renewal",
]
EMAIL_TEXTS = [
    "Sent {first} the proposal and a short summary",
    "Emailed {first} the case study they asked for",
    "Sent onboarding notes to {first}",
    "Followed up with {first} by email after the demo",
    "Emailed {first} a revised quote",
    "Sent {first} the contract for review",
]
NOTE_TEXTS = [
    "{first} prefers a phased rollout starting next quarter",
    "Met {first} at the trade show, interested in a demo",
    "{first} mentioned budget is approved for this year",
    "{first} is comparing us with two other vendors",
    "Lunch with {first}, good relationship",
    "{first} wants to involve their finance team before deciding",
]
FOLLOW_UP_TEXTS = [
    "Send {first} the updated quote",
    "Chase {first} for a decision",
    "Book a demo with {first}'s team",
    "Check {first} received the contract",
    "Call {first} about the pilot results",
    "Confirm the start date with {first}",
    "Ask {first} for a reference",
    "Share the security questionnaire with {first}",
]

PHONE_AREAS = ["212", "312", "415", "617", "206", "303", "512", "404"]


def _months_back(day: date, months: int) -> tuple[int, int]:
    index = day.year * 12 + (day.month - 1) - months
    return index // 12, index % 12 + 1


def _day_in_month(year: int, month: int, day: int) -> date:
    return date(year, month, min(day, calendar.monthrange(year, month)[1]))


def _open_close_date(today: date, close: tuple) -> date:
    """An open deal's close date from its plan: ("days", n) or ("month", months ahead, day)."""
    match close:
        case ("days", days):
            return today + timedelta(days=days)
        case ("month", months_ahead, day):
            year, month = _months_back(today, -months_ahead)
            return _day_in_month(year, month, day)
    raise ValueError(f"Unknown close date plan: {close}")


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _spread(start: datetime, end: datetime, count: int) -> list[datetime]:
    """`count` times from start to end, evenly spaced, ending on `end`."""
    if count == 1:
        return [end]
    step = (end - start) / (count - 1)
    return [start + step * i for i in range(count)]


def _first(name: str) -> str:
    return name.split()[0]


def insert(conn: Connection, today: date, now: datetime) -> None:
    """Inserts the sample data into empty tables. `now` is UTC; nothing is dated after it."""
    latest = now - timedelta(minutes=5)

    def cap(moment: datetime) -> datetime:
        return min(moment, latest)

    long_ago = _at(today - timedelta(days=420), 10)

    org_ids = []
    for i, (name, domain, industry, notes) in enumerate(ORGANIZATIONS):
        created = long_ago + timedelta(days=i * 3)
        org_ids.append(
            db.insert_one(
                conn,
                organizations.insert().values(
                    name=name,
                    website=f"https://www.{domain}.example",
                    industry=industry,
                    notes=notes,
                    created_at=created,
                    updated_at=created,
                ),
            )
        )

    contact_ids = []
    for i, (name, org, title, status) in enumerate(CONTACTS):
        domain = ORGANIZATIONS[org][1] if org is not None else "mail"
        local = name.lower().replace("'", "").replace("é", "e").replace("á", "a").replace(" ", ".").replace("-", "")
        created = long_ago + timedelta(days=10 + i * 2)
        contact_ids.append(
            db.insert_one(
                conn,
                contacts.insert().values(
                    name=name,
                    email=f"{local}@{domain}.example",
                    phone=f"({PHONE_AREAS[i % len(PHONE_AREAS)]}) 555-01{i:02d}",
                    job_title=title,
                    organization_id=org_ids[org] if org is not None else None,
                    status=status,
                    created_at=created,
                    updated_at=created,
                ),
            )
        )

    # Each deal: (row values, stage path, change times). Positions are set per column afterwards.
    planned = []

    for i, (org, contact, stage, dollars, close, path_key, typed) in enumerate(OPEN_DEALS):
        close_date = _open_close_date(today, close)
        path = OPEN_PATHS[path_key](stage)
        age = 18 + (i * 7) % 75 + 4 * len(path)
        last = _at(today - timedelta(days=1 + i % 6), 9 + i % 8, (i * 13) % 60)
        times = _spread(_at(today - timedelta(days=age), 10 + i % 6), last, len(path))
        planned.append((org, contact, stage, dollars, close_date, typed, path, [cap(t) for t in times]))

    for i, (org, contact, dollars, months_ago, day, path_key) in enumerate(WON_DEALS):
        year, month = _months_back(today, months_ago)
        close_date = min(_day_in_month(year, month, day), today)
        path = WON_PATHS[path_key]
        start = _at(close_date - timedelta(days=30 + (i * 11) % 45), 11)
        times = _spread(start, _at(close_date, 15, (i * 7) % 60), len(path))
        planned.append((org, contact, "won", dollars, close_date, None, path, [cap(t) for t in times]))

    for i, (org, contact, dollars, months_ago, day, lost_from) in enumerate(LOST_DEALS):
        year, month = _months_back(today, months_ago)
        close_date = min(_day_in_month(year, month, day), today)
        path = LOST_PATHS[lost_from]
        start = _at(close_date - timedelta(days=20 + (i * 9) % 40), 14)
        times = _spread(start, _at(close_date, 16, (i * 17) % 60), len(path))
        planned.append((org, contact, "lost", dollars, close_date, None, path, [cap(t) for t in times]))

    deal_rows = []  # (id, stage, contact index, created, close_date)
    for deal_index, (org, contact, stage, dollars, close_date, typed, path, times) in enumerate(planned):
        created = times[0]
        deal_id = db.insert_one(
            conn,
            deals.insert().values(
                name=DEAL_NAMES[deal_index],
                organization_id=org_ids[org],
                main_contact_id=contact_ids[contact] if contact is not None else None,
                stage=stage,
                value_cents=dollars * 100,
                probability=typed if typed is not None else USUAL_PROBABILITY[stage],
                close_date=close_date,
                position=0,
                created_at=created,
                updated_at=times[-1],
            ),
        )
        previous = None
        for to_stage, moment in zip(path, times):
            conn.execute(
                stage_changes.insert().values(
                    deal_id=deal_id, from_stage=previous, to_stage=to_stage, changed_at=moment, created_at=moment
                )
            )
            previous = to_stage
        deal_rows.append((deal_id, stage, contact, created, close_date, times[-1]))

    # Columns: open deals by close date, closed deals newest first.
    for stage in ["new", "qualified", "proposal", "negotiation", "won", "lost"]:
        column = [row for row in deal_rows if row[1] == stage]
        column.sort(key=lambda row: row[4], reverse=stage in ("won", "lost"))
        for position, row in enumerate(column):
            conn.execute(deals.update().where(deals.c.id == row[0]).values(position=position))

    _insert_activities(conn, today, cap, contact_ids, deal_rows)


def _insert_activities(conn, today, cap, contact_ids, deal_rows) -> None:
    texts = {"call": CALL_TEXTS, "email": EMAIL_TEXTS, "note": NOTE_TEXTS}
    types = ["call", "email", "note"]
    rows = []

    def add(kind, description, occurred, contact_id=None, deal_id=None, follow_up=None, done=False):
        occurred = cap(occurred)
        rows.append(
            {
                "type": kind,
                "description": description,
                "occurred_at": occurred,
                "contact_id": contact_id,
                "deal_id": deal_id,
                "follow_up_date": follow_up,
                "follow_up_done": done,
                "created_at": occurred,
                "updated_at": occurred,
            }
        )

    def person(index):
        return _first(CONTACTS[index][0]) if index is not None else "the team"

    # Follow-ups: 7 overdue, 9 in the next 7 days, 5 later, and 10 done.
    open_deals = [row for row in deal_rows if row[1] not in ("won", "lost")]
    overdue = [-2, -3, -5, -8, -11, -15, -20]
    soon = [0, 1, 1, 2, 3, 4, 5, 6, 6]
    later = [10, 14, 21, 30, 45]
    for n, offset in enumerate(overdue + soon + later):
        due = today + timedelta(days=offset)
        kind = types[n % 3]
        text = FOLLOW_UP_TEXTS[n % len(FOLLOW_UP_TEXTS)]
        occurred = _at(min(due, today) - timedelta(days=3 + n % 5), 10 + n % 7, (n * 11) % 60)
        if n % 2 == 0:
            deal = open_deals[(n * 5) % len(open_deals)]
            occurred = max(occurred, deal[3] + timedelta(hours=1))
            add(kind, text.format(first=person(deal[2])), occurred, deal_id=deal[0], follow_up=due)
        else:
            contact = (n * 7) % len(contact_ids)
            add(kind, text.format(first=person(contact)), occurred, contact_id=contact_ids[contact], follow_up=due)
    done = [4, 9, 13, 18, 25, 33, 41, 52, 64, 80]
    for i, offset in enumerate(done):
        due = today - timedelta(days=offset)
        contact = (i * 11 + 1) % len(contact_ids)
        text = FOLLOW_UP_TEXTS[(i + 3) % len(FOLLOW_UP_TEXTS)]
        add(
            types[i % 3],
            text.format(first=person(contact)),
            _at(due - timedelta(days=4), 11 + i % 5),
            contact_id=contact_ids[contact],
            follow_up=due,
            done=True,
        )

    # Two entries on every deal, between its creation and its close (or yesterday).
    for i, (deal_id, stage, contact, created, close_date, last_change) in enumerate(deal_rows):
        end = _at(close_date, 12) if stage in ("won", "lost") else _at(today - timedelta(days=1), 16)
        end = max(min(end, last_change + timedelta(days=2)), created + timedelta(hours=3))
        for j, moment in enumerate(_spread(created + timedelta(hours=2), end, 2)):
            kind = types[(i + j) % 3]
            add(kind, texts[kind][(i * 2 + j) % 6].format(first=person(contact)), moment, deal_id=deal_id)

    # The rest on contacts, more of them recent, until there are 180 in all.
    i = 0
    while len(rows) < 180:
        contact = (i * 3) % len(contact_ids)
        days_ago = 1 + (i * i * 7 + i * 3) % 300 if i % 3 else 1 + (i * 5) % 40
        kind = types[i % 3]
        add(
            kind,
            texts[kind][i % 6].format(first=person(contact)),
            _at(today - timedelta(days=days_ago), 9 + i % 9, (i * 23) % 60),
            contact_id=contact_ids[contact],
        )
        i += 1

    conn.execute(activities.insert(), rows)
