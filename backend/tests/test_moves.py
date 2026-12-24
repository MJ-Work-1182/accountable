"""Board moves and renumbering."""

from conftest import NOW, TODAY, add_deal, add_org, column, get_deal

from accountable import rules


def board(conn, org):
    """Four deals in New and three in Proposal, numbered 0..n-1."""
    new = [add_deal(conn, org, name=f"N{i}", stage="new", position=i) for i in range(4)]
    proposal = [add_deal(conn, org, name=f"P{i}", stage="proposal", position=i) for i in range(3)]
    return new, proposal


def ids(conn, stage):
    return [deal_id for deal_id, _ in column(conn, stage)]


def numbered_from_zero(conn, stage):
    return [position for _, position in column(conn, stage)] == list(range(len(column(conn, stage))))


def move(conn, deal_id, stage, index):
    return rules.move(conn, get_deal(conn, deal_id), stage, index, TODAY, NOW)


def test_within_a_column_down_and_up(conn):
    new, _ = board(conn, add_org(conn))
    move(conn, new[0], "new", 2)
    assert ids(conn, "new") == [new[1], new[2], new[0], new[3]]
    move(conn, new[3], "new", 0)
    assert ids(conn, "new") == [new[3], new[1], new[2], new[0]]
    assert numbered_from_zero(conn, "new")


def test_within_a_column_to_the_bottom(conn):
    new, _ = board(conn, add_org(conn))
    move(conn, new[1], "new", 3)
    assert ids(conn, "new") == [new[0], new[2], new[3], new[1]]


def test_between_columns_to_the_middle(conn):
    new, proposal = board(conn, add_org(conn))
    result = move(conn, new[1], "proposal", 1)
    assert ids(conn, "proposal") == [proposal[0], new[1], proposal[1], proposal[2]]
    assert ids(conn, "new") == [new[0], new[2], new[3]]
    assert numbered_from_zero(conn, "new") and numbered_from_zero(conn, "proposal")
    assert result.columns == {"new": ids(conn, "new"), "proposal": ids(conn, "proposal")}


def test_between_columns_to_the_top_and_the_bottom(conn):
    new, _proposal = board(conn, add_org(conn))
    move(conn, new[0], "proposal", 0)
    assert ids(conn, "proposal")[0] == new[0]
    move(conn, new[1], "proposal", 99)  # past the end means the bottom
    assert ids(conn, "proposal")[-1] == new[1]
    assert numbered_from_zero(conn, "proposal") and numbered_from_zero(conn, "new")


def test_into_an_empty_column(conn):
    new, _ = board(conn, add_org(conn))
    move(conn, new[2], "won", 0)
    assert column(conn, "won") == [(new[2], 0)]


def test_a_stage_change_without_a_place_goes_to_the_top(conn):
    new, proposal = board(conn, add_org(conn))
    rules.apply_stage_change(conn, get_deal(conn, new[3]), "proposal", TODAY, NOW)
    assert ids(conn, "proposal") == [new[3], *proposal]


def test_a_move_to_won_reports_what_else_changed(conn):
    new, _ = board(conn, add_org(conn))
    result = move(conn, new[0], "won", 0)
    assert result.changed
    assert result.values == {"stage": "won", "probability": 100, "close_date": TODAY}


# Through the API.


def api_column(client, stage):
    return [(d["id"], d["position"]) for d in client.get("/api/pipeline").json()["columns"][stage]]


def test_api_move_between_columns_reports_what_else_changed(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    deal = new_deal(client, org["id"], stage="negotiation", close_date="2026-07-31")
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    body = response.json()
    assert response.status_code == 200
    assert body["changed"] == {"stage": "won", "probability": 100, "close_date": "2026-06-17"}
    assert (body["deal"]["stage"], body["deal"]["probability"], body["deal"]["close_date"]) == (
        "won",
        100,
        "2026-06-17",
    )
    assert body["columns"] == {"negotiation": [], "won": [deal["id"]]}


def test_api_move_within_a_column(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    c, b, a = (new_deal(client, org["id"], name)["id"] for name in "cba")  # each new one goes on top: a, b, c
    assert [i for i, _ in api_column(client, "new")] == [a, b, c]
    body = client.post(f"/api/deals/{a}/move", json={"stage": "new", "index": 2}).json()
    assert body["changed"] == {}
    assert api_column(client, "new") == [(b, 0), (c, 1), (a, 2)]
    assert body["columns"] == {"new": [b, c, a]}


def test_a_deal_moved_from_the_form_goes_to_the_top(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    existing = [new_deal(client, org["id"], f"P{i}", stage="proposal")["id"] for i in range(2)]
    moved = new_deal(client, org["id"], "Mover")["id"]
    client.patch(f"/api/deals/{moved}", json={"stage": "proposal"})
    assert [i for i, _ in api_column(client, "proposal")] == [moved, existing[1], existing[0]]


def test_api_move_refuses_bad_input(client):
    from conftest import new_deal, new_org

    org = new_org(client)
    deal = new_deal(client, org["id"])
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "maybe", "index": 0}).status_code == 422
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": -1}).status_code == 422
    assert client.post("/api/deals/999/move", json={"stage": "won", "index": 0}).status_code == 404
