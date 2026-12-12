"""Regression tests for bugs found in review."""

from datetime import datetime, timedelta, timezone


def test_timestamps_are_serialized_as_utc(client, make_product):
    p = make_product(initial_quantity=1)
    txn = client.get("/api/transactions", params={"product_id": p["id"]}).json()["items"][0]
    created = datetime.fromisoformat(txn["created_at"])
    # Without an offset, browsers read the value as local time and show the wrong hour.
    assert created.utcoffset() == timedelta(0)
    assert abs(datetime.now(timezone.utc) - created) < timedelta(minutes=1)


def test_date_filter_honours_utc_offset(client, make_product):
    p = make_product(initial_quantity=1)
    txn = client.get("/api/transactions", params={"product_id": p["id"]}).json()["items"][0]
    created = datetime.fromisoformat(txn["created_at"])
    ist = timezone(timedelta(hours=5, minutes=30))

    def count(**params):
        return client.get("/api/transactions", params={"product_id": p["id"], **params}).json()["total"]

    # The same instants written in IST must give the same answers as in UTC.
    assert count(date_from=(created - timedelta(seconds=1)).astimezone(ist).isoformat()) == 1
    assert count(date_from=(created + timedelta(seconds=1)).astimezone(ist).isoformat()) == 0
    assert count(date_to=(created - timedelta(seconds=1)).astimezone(ist).isoformat()) == 0


def test_search_treats_wildcards_literally(client, make_product):
    make_product(sku="AB_1", name="Underscore item")
    make_product(sku="ABX1", name="Plain item")
    make_product(sku="PCT-1", name="100% cotton")

    def skus(q):
        return sorted(i["sku"] for i in client.get("/api/products", params={"q": q}).json()["items"])

    assert skus("ab_1") == ["AB_1"]
    assert skus("100%") == ["PCT-1"]
    assert skus("%") == ["PCT-1"]


def test_unhandled_errors_use_standard_shape(engine):
    from fastapi.testclient import TestClient

    from app.main import create_app

    app = create_app(create_tables=False)

    @app.get("/api/_boom")
    def boom():
        raise RuntimeError("kaboom")

    with TestClient(app, raise_server_exceptions=False) as c:
        r = c.get("/api/_boom")
    assert r.status_code == 500
    assert r.json()["error"]["code"] == "internal_error"
    assert "kaboom" not in r.text
