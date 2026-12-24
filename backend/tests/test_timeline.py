"""Deal and contact timelines: newest first, each entry once, following the main contact."""

from conftest import log, new_contact, new_deal, new_org


def entries(client, path, **params):
    return client.get(path, params=params).json()["entries"]


def test_deal_timeline_newest_first_with_kinds(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])  # "Created in New" at 2026-06-17 09:30
    log(client, "Older call", type="call", deal_id=deal["id"], occurred_at="2026-06-10T10:00:00Z")
    log(client, "Newest note", deal_id=deal["id"], occurred_at="2026-06-17T11:00:00Z", follow_up_date="2026-06-20")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "index": 0})
    timeline = entries(client, f"/api/deals/{deal['id']}/timeline")
    assert [e["description"] for e in timeline] == [
        "Newest note",
        "Moved from New to Qualified",
        "Created in New",
        "Older call",
    ]
    assert [e["editable"] for e in timeline] == [True, False, False, True]
    assert timeline[0]["kind"] == "activity" and timeline[1]["kind"] == "stage_change"
    assert (timeline[0]["follow_up_date"], timeline[0]["follow_up_done"]) == ("2026-06-20", False)
    assert timeline[3]["type"] == "call"


def test_contact_timeline_takes_in_their_deals_once_each(client):
    org = new_org(client)
    maria = new_contact(client, organization_id=org["id"])
    own = log(client, "Own note", contact_id=maria["id"], occurred_at="2026-06-12T10:00:00Z")
    deal = new_deal(client, org["id"], main_contact_id=maria["id"])
    on_deal = log(client, "Deal call", type="call", deal_id=deal["id"], occurred_at="2026-06-14T10:00:00Z")
    timeline = entries(client, f"/api/contacts/{maria['id']}/timeline")
    assert [e["description"] for e in timeline] == ["Created in New", "Deal call", "Own note"]
    ids = [(e["kind"], e["id"]) for e in timeline]
    assert len(ids) == len(set(ids)), "each entry once"
    by_id = {e["id"]: e for e in timeline if e["kind"] == "activity"}
    assert by_id[on_deal["id"]]["deal"] == {"id": deal["id"], "name": "Website redesign"}
    assert by_id[own["id"]]["deal"] is None


def test_entries_move_when_a_deals_main_contact_changes(client):
    org = new_org(client)
    maria = new_contact(client, organization_id=org["id"])
    daniel = new_contact(client, "Daniel Okafor", organization_id=org["id"])
    deal = new_deal(client, org["id"], main_contact_id=maria["id"])
    log(client, "Deal call", deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": daniel["id"]})
    assert entries(client, f"/api/contacts/{maria['id']}/timeline") == []
    assert [e["description"] for e in entries(client, f"/api/contacts/{daniel['id']}/timeline")] == [
        "Created in New",
        "Deal call",
    ]


def test_limit_and_offset(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])
    for day in range(1, 13):
        log(client, f"Day {day}", deal_id=deal["id"], occurred_at=f"2026-06-{day:02d}T10:00:00Z")
    first = client.get(f"/api/deals/{deal['id']}/timeline", params={"limit": 5}).json()
    assert (len(first["entries"]), first["total"], first["has_more"]) == (5, 13, True)
    assert first["entries"][0]["description"] == "Created in New"
    last = client.get(f"/api/deals/{deal['id']}/timeline", params={"limit": 5, "offset": 10}).json()
    assert [e["description"] for e in last["entries"]] == ["Day 3", "Day 2", "Day 1"]
    assert last["has_more"] is False


def test_timeline_for_a_missing_record(client):
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/contacts/999/timeline").json() == {"detail": "This contact no longer exists."}


def test_last_activity_for_one_contact_matches_the_full_list(conn):
    """Loading one contact works out only their last activity, with the same answer as the list."""
    from datetime import datetime

    from conftest import add_activity, add_contact, add_deal, add_org, add_stage_change

    from accountable import timeline

    org = add_org(conn)
    maria = add_contact(conn, "Maria Lopez", organization_id=org)
    sam = add_contact(conn, "Sam Okafor", organization_id=org)
    add_activity(conn, contact_id=maria, occurred_at=datetime(2026, 6, 1, 10))
    deal = add_deal(conn, org, main_contact_id=maria)
    add_stage_change(conn, deal, None, "new", datetime(2026, 6, 5, 9))
    add_activity(conn, contact_id=sam, occurred_at=datetime(2026, 6, 9, 12))

    everyone = timeline.last_activity_by_contact(conn)
    assert everyone == {maria: datetime(2026, 6, 5, 9), sam: datetime(2026, 6, 9, 12)}
    assert timeline.last_activity_by_contact(conn, maria) == {maria: everyone[maria]}
    assert timeline.last_activity_by_contact(conn, sam) == {sam: everyone[sam]}
