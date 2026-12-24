"""The app is reachable only from this computer, and other websites can't use it."""

from conftest import new_org


def test_a_foreign_host_is_refused(client):
    assert client.get("/api/meta", headers={"Host": "evil.example"}).status_code == 400
    assert client.get("/api/meta", headers={"Host": "localhost:5173"}).status_code == 200
    assert client.get("/api/meta", headers={"Host": "127.0.0.1:8000"}).status_code == 200


def test_a_body_that_isnt_json_is_refused(client):
    for content_type in ("text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x"):
        response = client.post("/api/organizations", content='{"name": "Evil"}', headers={"Content-Type": content_type})
        assert response.status_code == 415, content_type
        assert response.json() == {"detail": "Send the details as JSON."}
    assert client.get("/api/organizations").json() == []


def test_a_patch_without_json_is_refused(client):
    org = new_org(client)
    response = client.patch(
        f"/api/organizations/{org['id']}", content="name=Evil", headers={"Content-Type": "text/plain"}
    )
    assert response.status_code == 415


def test_no_cors_headers_are_sent(client):
    response = client.get("/api/organizations", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in {k.lower() for k in response.headers}
    preflight = client.options(
        "/api/organizations",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert "access-control-allow-origin" not in {k.lower() for k in preflight.headers}
    assert preflight.status_code >= 400
