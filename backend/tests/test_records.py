"""Add, read, edit and list for each record, through the API."""

from conftest import new_contact, new_deal, new_org

from accountable.tables import activities


def test_meta_lists_stages_statuses_types_and_today(client):
    meta = client.get("/api/meta").json()
    assert [s["key"] for s in meta["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert meta["stages"][2] == {"key": "proposal", "label": "Proposal", "probability": 50}
    assert meta["statuses"] == ["lead", "qualified", "customer"]
    assert meta["activity_types"] == ["note", "call", "email"]
    assert meta["today"] == "2026-06-17"


def test_organization_add_read_edit_list(client):
    org = new_org(client, website="northwind.example", industry="Retail", notes="Twelve stores")
    assert org["website"] == "https://northwind.example"
    assert (org["contact_count"], org["open_deal_count"], org["open_value"]) == (0, 0, 0)

    edited = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Logistics", "notes": None}).json()
    assert (edited["name"], edited["industry"], edited["notes"]) == ("Northwind Traders", "Logistics", None)

    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert detail["industry"] == "Logistics" and detail["contacts"] == [] and detail["deals"] == []
    assert [o["id"] for o in client.get("/api/organizations").json()] == [org["id"]]


def test_organization_list_extras(client):
    org = new_org(client)
    other = new_org(client, "Brightline Software")
    new_contact(client, organization_id=org["id"])
    new_contact(client, "Daniel Okafor", organization_id=org["id"])
    new_deal(client, org["id"], value=36000, stage="proposal")
    new_deal(client, org["id"], "ERP rollout", value=1250.50, stage="new")
    new_deal(client, org["id"], "Old win", value=99000, stage="won", close_date="2026-06-01")
    rows = {o["id"]: o for o in client.get("/api/organizations").json()}
    assert (rows[org["id"]]["contact_count"], rows[org["id"]]["open_deal_count"], rows[org["id"]]["open_value"]) == (
        2,
        2,
        37250.5,
    )
    assert rows[other["id"]]["open_value"] == 0

    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert sorted(c["name"] for c in detail["contacts"]) == ["Daniel Okafor", "Maria Lopez"]
    assert {d["name"]: d["stage"] for d in detail["deals"]} == {
        "Website redesign": "proposal",
        "ERP rollout": "new",
        "Old win": "won",
    }


def test_industries_in_use(client):
    new_org(client, industry="Retail")
    new_org(client, "B", industry="software")
    new_org(client, "C", industry="Retail")
    new_org(client, "D")
    assert client.get("/api/organizations/industries").json() == ["Retail", "software"]


def test_contact_add_read_edit_list(client, conn_for):
    org = new_org(client)
    contact = new_contact(
        client, organization_id=org["id"], email="maria.lopez@northwind.example", job_title="Head of Operations"
    )
    assert (contact["status"], contact["organization_name"], contact["last_activity"]) == (
        "lead",
        "Northwind Traders",
        None,
    )

    edited = client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer", "organization_id": None}).json()
    assert (edited["status"], edited["organization_id"], edited["organization_name"]) == ("customer", None, None)

    deal = new_deal(client, org["id"], main_contact_id=contact["id"])
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert detail["deals"][0]["organization_name"] == "Northwind Traders"


def test_contact_last_activity_is_the_newest_timeline_entry(client, conn_for):
    org = new_org(client)
    contact = new_contact(client, organization_id=org["id"])
    client.post(
        "/api/activities",
        json={
            "contact_id": contact["id"],
            "type": "call",
            "description": "Called",
            "occurred_at": "2026-06-01T10:00:00Z",
        },
    )
    row = next(c for c in client.get("/api/contacts").json() if c["id"] == contact["id"])
    assert row["last_activity"] == "2026-06-01T10:00:00Z"
    # A deal they're the main contact on brings its "Created in" entry, which is newer.
    new_deal(client, org["id"], main_contact_id=contact["id"])
    row = next(c for c in client.get("/api/contacts").json() if c["id"] == contact["id"])
    assert row["last_activity"] == "2026-06-17T09:30:00Z"


def test_deal_add_read_edit_list(client):
    org = new_org(client)
    deal = new_deal(client, org["id"], value="48000.50", stage="qualified")
    assert (deal["stage"], deal["probability"], deal["value"], deal["expected"]) == ("qualified", 25, 48000.5, 12000.13)
    assert (deal["organization_name"], deal["main_contact_name"], deal["late"]) == ("Northwind Traders", None, False)

    edited = client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Website rebuild", "close_date": "2026-06-10"}
    ).json()
    assert (edited["name"], edited["late"]) == ("Website rebuild", True)
    assert client.get(f"/api/deals/{deal['id']}").json()["name"] == "Website rebuild"
    assert [d["id"] for d in client.get("/api/deals").json()] == [deal["id"]]


def test_a_deal_added_at_won_gets_todays_close_date_and_a_created_entry(client):
    org = new_org(client)
    response = client.post(
        "/api/deals", json={"name": "Quick win", "organization_id": org["id"], "value": 5000, "stage": "won"}
    )
    deal = response.json()
    assert (deal["close_date"], deal["probability"], deal["expected"]) == ("2026-06-17", 100, None)
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()["entries"]
    assert [e["description"] for e in entries] == ["Created in Won"]


def test_deal_edit_changing_stage_follows_the_rules(client):
    org = new_org(client)
    deal = new_deal(client, org["id"], stage="proposal", close_date="2026-08-01")
    edited = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert (edited["stage"], edited["probability"], edited["close_date"]) == ("won", 100, "2026-06-17")
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()["entries"]
    assert entries[0]["description"] == "Moved from Proposal to Won"


def test_deal_edit_typed_values_win_over_the_stage_rules(client):
    org = new_org(client)
    deal = new_deal(client, org["id"], stage="proposal")
    edited = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "probability": 90, "close_date": "2026-06-02"}
    ).json()
    assert (edited["probability"], edited["close_date"]) == (90, "2026-06-02")


def test_two_records_can_share_a_name(client):
    a = new_org(client, "Acme")
    b = new_org(client, "Acme")
    assert a["id"] != b["id"]
    new_contact(client, "Sam Lee")
    new_contact(client, "Sam Lee")
    assert len([c for c in client.get("/api/contacts").json() if c["name"] == "Sam Lee"]) == 2


def test_missing_records_are_404_in_plain_words(client):
    for path, kind in [("organizations", "organization"), ("contacts", "contact"), ("deals", "deal")]:
        response = client.get(f"/api/{path}/999")
        assert response.status_code == 404
        assert response.json() == {"detail": f"This {kind} no longer exists."}
        assert client.patch(f"/api/{path}/999", json={"name": "X"}).status_code == 404
        assert client.delete(f"/api/{path}/999").status_code == 404
    assert client.patch("/api/activities/999", json={"description": "X"}).json() == {
        "detail": "This activity no longer exists."
    }


def test_a_deleted_id_is_never_reused(client):
    first = new_org(client, "First")
    assert client.delete(f"/api/organizations/{first['id']}").status_code == 204
    second = new_org(client, "Second")
    assert second["id"] > first["id"]
    assert client.get(f"/api/organizations/{first['id']}").status_code == 404


def test_activity_add_edit_and_tick(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])
    response = client.post(
        "/api/activities",
        json={
            "deal_id": deal["id"],
            "type": "email",
            "description": "Sent the proposal",
            "occurred_at": "2026-06-16T15:05:00+02:00",
            "follow_up_date": "2026-06-20",
        },
    )
    activity = response.json()
    assert response.status_code == 201
    assert activity["occurred_at"] == "2026-06-16T13:05:00Z", "stored in UTC"
    assert (activity["follow_up_date"], activity["follow_up_done"]) == ("2026-06-20", False)
    ticked = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}).json()
    assert ticked["follow_up_done"] is True
    edited = client.patch(
        f"/api/activities/{activity['id']}", json={"description": "Sent the revised proposal", "type": "call"}
    ).json()
    assert (edited["description"], edited["type"], edited["deal_id"]) == (
        "Sent the revised proposal",
        "call",
        deal["id"],
    )


def test_an_activitys_contact_or_deal_cant_be_changed(client):
    org = new_org(client)
    deal = new_deal(client, org["id"])
    activity = client.post(
        "/api/activities", json={"deal_id": deal["id"], "description": "Note", "occurred_at": "2026-06-16T10:00:00Z"}
    ).json()
    response = client.patch(f"/api/activities/{activity['id']}", json={"deal_id": 5})
    assert response.status_code == 422


def test_pipeline_groups_deals_by_stage_in_position_order(client):
    org = new_org(client)
    first = new_deal(client, org["id"], "First", stage="proposal")
    second = new_deal(client, org["id"], "Second", stage="proposal")
    new_deal(client, org["id"], "Won one", stage="won", close_date="2026-06-01")
    columns = client.get("/api/pipeline").json()["columns"]
    assert list(columns) == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [d["id"] for d in columns["proposal"]] == [second["id"], first["id"]], "new deals go to the top"
    assert [d["name"] for d in columns["won"]] == ["Won one"]
    assert columns["won"][0]["expected"] is None


def test_activity_needs_an_existing_parent(client, conn_for):
    response = client.post(
        "/api/activities", json={"contact_id": 999, "description": "Note", "occurred_at": "2026-06-16T10:00:00Z"}
    )
    assert response.status_code == 404
    with conn_for(client) as conn:
        assert conn.execute(activities.select()).first() is None
