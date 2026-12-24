from fastapi.testclient import TestClient


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["cities"] >= 3


def test_list_and_filter_cities(client):
    r = client.get("/v1/cities?country=MA")
    assert r.status_code == 200
    names = {c["name"] for c in r.json()["items"]}
    assert "Marrakech" in names and "Casablanca" in names


def test_city_search_tolerates_typo(client):
    r = client.get("/v1/cities?q=marakech")
    assert [c["name"] for c in r.json()["items"]] == ["Marrakech"]


def test_city_detail_has_provenance_and_estimates(client):
    cid = client.get("/v1/cities?q=Marrakech").json()["items"][0]["id"]
    d = client.get(f"/v1/cities/{cid}").json()
    assert d["dailyBudgetEur"]["isEstimate"] is True
    assert d["source"]["url"] and d["climate"] and d["topPlaces"]


def test_unknown_city_uses_error_format(client):
    r = client.get("/v1/cities/999999")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "CITY_NOT_FOUND"


def test_validation_error_format(client):
    r = client.get("/v1/cities?limit=0")
    assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_internal_token_enforced(monkeypatch, client):
    from app.config import settings
    monkeypatch.setattr(settings, "internal_token", "secret")
    assert client.get("/v1/cities").status_code == 401
    assert client.get("/v1/cities", headers={"X-Internal-Token": "secret"}).status_code == 200
    assert client.get("/health").status_code == 200   # health reste public
