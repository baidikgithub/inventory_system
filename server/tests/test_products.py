def test_create_and_get_product(client, make_category, make_supplier):
    cat = make_category()
    sup = make_supplier()
    r = client.post(
        "/api/products",
        json={
            "sku": "abc-1",
            "name": "  Widget  ",
            "unit_price": "12.50",
            "reorder_level": 3,
            "category_id": cat["id"],
            "supplier_id": sup["id"],
            "initial_quantity": 10,
        },
    )
    assert r.status_code == 201, r.text
    p = r.json()
    assert p["sku"] == "ABC-1"  # normalised
    assert p["name"] == "Widget"  # trimmed
    assert p["unit_price"] == 12.5
    assert p["quantity_on_hand"] == 10
    assert p["category_name"] == cat["name"]
    assert p["supplier_name"] == sup["name"]
    assert p["is_low_stock"] is False

    # Opening stock is recorded in the ledger.
    hist = client.get(f"/api/products/{p['id']}/transactions").json()
    assert hist["total"] == 1
    assert hist["items"][0]["type"] == "ADJUSTMENT"
    assert hist["items"][0]["balance_after"] == 10


def test_duplicate_sku_is_conflict_case_insensitive(client, make_product):
    make_product(sku="DUP-1")
    r = client.post("/api/products", json={"sku": "dup-1", "name": "Other"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"


def test_validation_errors_have_consistent_shape(client):
    r = client.post("/api/products", json={"sku": "", "name": "", "unit_price": -1, "reorder_level": -5})
    assert r.status_code == 422
    body = r.json()["error"]
    assert body["code"] == "validation_error"
    fields = {d["field"] for d in body["details"]}
    assert {"sku", "name", "unit_price", "reorder_level"} <= fields


def test_unknown_category_rejected(client):
    r = client.post("/api/products", json={"sku": "X1", "name": "X", "category_id": 999})
    assert r.status_code == 404


def test_update_product_cannot_change_quantity(client, make_product):
    p = make_product(initial_quantity=5)
    r = client.put(f"/api/products/{p['id']}", json={"name": "Renamed", "quantity_on_hand": 999})
    assert r.status_code == 200
    assert r.json()["name"] == "Renamed"
    assert r.json()["quantity_on_hand"] == 5


def test_update_can_clear_category(client, make_product, make_category):
    cat = make_category()
    p = make_product(category_id=cat["id"])
    r = client.put(f"/api/products/{p['id']}", json={"category_id": None})
    assert r.status_code == 200
    assert r.json()["category_id"] is None


def test_search_filter_sort_and_paginate(client, make_product, make_supplier):
    sup = make_supplier()
    make_product(sku="CAB-1", name="Cable short", initial_quantity=100, reorder_level=10)
    make_product(sku="CAB-2", name="Cable long", initial_quantity=2, reorder_level=10, supplier_id=sup["id"])
    make_product(sku="MOU-1", name="Mouse", initial_quantity=0, reorder_level=1)

    r = client.get("/api/products", params={"q": "cable"}).json()
    assert r["total"] == 2

    low = client.get("/api/products", params={"stock_status": "low"}).json()
    assert {p["sku"] for p in low["items"]} == {"CAB-2", "MOU-1"}

    out = client.get("/api/products", params={"stock_status": "out"}).json()
    assert [p["sku"] for p in out["items"]] == ["MOU-1"]

    by_sup = client.get("/api/products", params={"supplier_id": sup["id"]}).json()
    assert [p["sku"] for p in by_sup["items"]] == ["CAB-2"]

    sorted_desc = client.get("/api/products", params={"sort": "-quantity"}).json()
    assert [p["sku"] for p in sorted_desc["items"]] == ["CAB-1", "CAB-2", "MOU-1"]

    page2 = client.get("/api/products", params={"page": 2, "page_size": 2}).json()
    assert page2["total"] == 3 and len(page2["items"]) == 1


def test_delete_product_without_history(client, make_product):
    p = make_product()
    assert client.delete(f"/api/products/{p['id']}").status_code == 204
    assert client.get(f"/api/products/{p['id']}").status_code == 404


def test_delete_product_with_history_is_blocked(client, make_product):
    p = make_product(initial_quantity=3)
    r = client.delete(f"/api/products/{p['id']}")
    assert r.status_code == 409
    assert "Deactivate" in r.json()["error"]["message"]
