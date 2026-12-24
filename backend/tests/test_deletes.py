"""Every row of the Deleting table, and previews that match what the delete does."""

from conftest import log, new_contact, new_deal, new_org


def test_organization_with_no_deals_keeps_its_contacts(client):
    org = new_org(client)
    people = [new_contact(client, f"Person {i}", organization_id=org["id"]) for i in range(4)]
    preview = client.get(f"/api/organizations/{org['id']}/delete-preview").json()
    assert preview == {
        "name": "Northwind Traders",
        "contact_count": 4,
        "deal_count": 0,
        "can_delete": True,
        "message": "Delete Northwind Traders? Its 4 contacts will stay, with no organization. This can't be undone.",
    }
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    remaining = {c["id"]: c for c in client.get("/api/contacts").json()}
    assert len(remaining) == preview["contact_count"]
    assert all(remaining[p["id"]]["organization_id"] is None for p in people)


def test_organization_with_deals_cant_be_deleted(client):
    org = new_org(client)
    for i in range(3):
        new_deal(client, org["id"], f"Deal {i}")
    message = (
        "Northwind Traders has 3 deals, so it can't be deleted. Move them to another organization or delete them first."
    )
    preview = client.get(f"/api/organizations/{org['id']}/delete-preview").json()
    assert (preview["can_delete"], preview["deal_count"], preview["message"]) == (False, 3, message)
    response = client.delete(f"/api/organizations/{org['id']}")
    assert response.status_code == 409
    assert response.json() == {"detail": message}
    assert client.get(f"/api/organizations/{org['id']}").status_code == 200


def test_organization_with_only_won_or_lost_deals_cant_be_deleted(client):
    org = new_org(client)
    new_deal(client, org["id"], "Won", stage="won", close_date="2026-06-01")
    new_deal(client, org["id"], "Lost", stage="lost", close_date="2026-05-01")
    response = client.delete(f"/api/organizations/{org['id']}")
    assert response.status_code == 409
    assert response.json()["detail"].startswith("Northwind Traders has 2 deals, so it can't be deleted.")


def test_contact_delete_keeps_deals_and_deletes_their_activities(client):
    org = new_org(client)
    maria = new_contact(client, organization_id=org["id"])
    deals = [new_deal(client, org["id"], f"Deal {i}", main_contact_id=maria["id"]) for i in range(2)]
    for i in range(5):
        log(client, f"Activity {i}", contact_id=maria["id"])
    deal_activity = log(client, "On the deal", deal_id=deals[0]["id"])
    preview = client.get(f"/api/contacts/{maria['id']}/delete-preview").json()
    assert preview == {
        "name": "Maria Lopez",
        "deal_count": 2,
        "activity_count": 5,
        "message": "Delete Maria Lopez? Their 2 deals will stay, with no main contact, and their 5 activities will be deleted. This can't be undone.",
    }
    assert client.delete(f"/api/contacts/{maria['id']}").status_code == 204
    for deal in deals:
        assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] is None
    # D3: the deal's own activity stays, because it belongs to the deal.
    entries = client.get(f"/api/deals/{deals[0]['id']}/timeline").json()["entries"]
    assert deal_activity["id"] in [e["id"] for e in entries if e["kind"] == "activity"]
    assert client.patch(f"/api/activities/{deal_activity['id']}", json={"description": "Still here"}).status_code == 200


def test_contact_delete_messages_with_nothing_linked(client):
    sam = new_contact(client, "Sam Taylor")
    assert (
        client.get(f"/api/contacts/{sam['id']}/delete-preview").json()["message"]
        == "Delete Sam Taylor? This can't be undone."
    )
    jo = new_contact(client, "Jo Park")
    log(client, contact_id=jo["id"])
    assert (
        client.get(f"/api/contacts/{jo['id']}/delete-preview").json()["message"]
        == "Delete Jo Park? Their 1 activity will be deleted. This can't be undone."
    )


def test_deal_delete_removes_its_activities_and_stage_history(client, conn_for):
    from sqlalchemy import func, select

    from accountable.tables import activities, stage_changes

    org = new_org(client)
    deal = new_deal(client, org["id"])
    for i in range(6):
        log(client, f"Activity {i}", deal_id=deal["id"])
    preview = client.get(f"/api/deals/{deal['id']}/delete-preview").json()
    assert preview["message"] == "Delete Website redesign? Its 6 activities will be deleted. This can't be undone."
    assert preview["activity_count"] == 6
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    with conn_for(client) as conn:
        assert conn.execute(select(func.count()).select_from(activities)).scalar_one() == 0
        assert conn.execute(select(func.count()).select_from(stage_changes)).scalar_one() == 0


def test_deleting_a_won_deal_says_its_revenue_leaves(client):
    org = new_org(client)
    deal = new_deal(client, org["id"], stage="won", close_date="2026-06-01")
    preview = client.get(f"/api/deals/{deal['id']}/delete-preview").json()
    assert preview["won"] is True
    assert "Its revenue will leave the dashboard." in preview["message"]


def test_deleting_a_deal_renumbers_its_column(client):
    org = new_org(client)
    a, b, c = (new_deal(client, org["id"], name) for name in "abc")
    client.delete(f"/api/deals/{b['id']}")
    column = client.get("/api/pipeline").json()["columns"]["new"]
    assert [(d["id"], d["position"]) for d in column] == [(c["id"], 0), (a["id"], 1)]


def test_activity_delete_removes_it_from_every_timeline(client):
    org = new_org(client)
    maria = new_contact(client, organization_id=org["id"])
    deal = new_deal(client, org["id"], main_contact_id=maria["id"])
    activity = log(client, deal_id=deal["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    for path in (f"/api/deals/{deal['id']}/timeline", f"/api/contacts/{maria['id']}/timeline"):
        assert all(e["kind"] != "activity" for e in client.get(path).json()["entries"])


def test_previews_for_missing_records_are_404(client):
    for path in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{path}/999/delete-preview").status_code == 404
