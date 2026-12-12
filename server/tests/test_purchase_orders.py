from sqlalchemy import select

from app.core.exceptions import ConflictError
from app.models import Product
from app.services import purchase_order_service


def _create_po(client, supplier_id, items):
    r = client.post("/api/purchase-orders", json={"supplier_id": supplier_id, "items": items})
    assert r.status_code == 201, r.text
    return r.json()


def test_create_po_computes_totals(client, make_supplier, make_product):
    s = make_supplier()
    a = make_product()
    b = make_product()
    po = _create_po(
        client,
        s["id"],
        [
            {"product_id": a["id"], "quantity": 3, "unit_cost": "2.50"},
            {"product_id": b["id"], "quantity": 2, "unit_cost": "10.00"},
        ],
    )
    assert po["po_number"].startswith("PO-")
    assert po["status"] == "ORDERED"
    assert po["total_amount"] == 27.5
    assert len(po["items"]) == 2


def test_po_validation(client, make_supplier, make_product):
    s = make_supplier()
    p = make_product()
    # No items.
    assert client.post("/api/purchase-orders", json={"supplier_id": s["id"], "items": []}).status_code == 422
    # Duplicate product lines.
    dup = [{"product_id": p["id"], "quantity": 1, "unit_cost": "1"}] * 2
    assert client.post("/api/purchase-orders", json={"supplier_id": s["id"], "items": dup}).status_code == 422
    # Unknown product.
    r = client.post(
        "/api/purchase-orders",
        json={"supplier_id": s["id"], "items": [{"product_id": 999, "quantity": 1, "unit_cost": "1"}]},
    )
    assert r.status_code == 404
    # Expected date before order date.
    r = client.post(
        "/api/purchase-orders",
        json={
            "supplier_id": s["id"],
            "order_date": "2026-05-10",
            "expected_date": "2026-05-01",
            "items": [{"product_id": p["id"], "quantity": 1, "unit_cost": "1"}],
        },
    )
    assert r.status_code == 422


def test_receive_po_adds_stock_once(client, make_supplier, make_product):
    s = make_supplier()
    a = make_product(initial_quantity=1)
    b = make_product()
    po = _create_po(
        client,
        s["id"],
        [
            {"product_id": a["id"], "quantity": 5, "unit_cost": "1.00"},
            {"product_id": b["id"], "quantity": 7, "unit_cost": "2.00"},
        ],
    )
    r = client.post(f"/api/purchase-orders/{po['id']}/receive")
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "RECEIVED"
    assert r.json()["received_at"] is not None

    assert client.get(f"/api/products/{a['id']}").json()["quantity_on_hand"] == 6
    assert client.get(f"/api/products/{b['id']}").json()["quantity_on_hand"] == 7

    txns = client.get("/api/transactions", params={"type": "RECEIPT"}).json()
    assert txns["total"] == 2
    assert all(t["po_number"] == po["po_number"] for t in txns["items"])

    # Receiving twice is rejected and does not double the stock.
    assert client.post(f"/api/purchase-orders/{po['id']}/receive").status_code == 409
    assert client.get(f"/api/products/{a['id']}").json()["quantity_on_hand"] == 6


def test_receive_po_rolls_back_all_lines_on_failure(client, db, monkeypatch, make_supplier, make_product):
    s = make_supplier()
    a = make_product()
    b = make_product()
    po = _create_po(
        client,
        s["id"],
        [
            {"product_id": a["id"], "quantity": 5, "unit_cost": "1.00"},
            {"product_id": b["id"], "quantity": 5, "unit_cost": "1.00"},
        ],
    )

    # Make the second line fail after the first has already been applied.
    real = purchase_order_service.apply_movement
    calls = {"n": 0}

    def flaky(*args, **kwargs):
        calls["n"] += 1
        if calls["n"] == 2:
            raise ConflictError("simulated failure on line 2")
        return real(*args, **kwargs)

    monkeypatch.setattr(purchase_order_service, "apply_movement", flaky)

    r = client.post(f"/api/purchase-orders/{po['id']}/receive")
    assert r.status_code == 409
    assert calls["n"] == 2

    # Line A must not have been received either, and the PO stays ORDERED.
    assert db.scalar(select(Product.quantity_on_hand).where(Product.id == a["id"])) == 0
    assert client.get(f"/api/purchase-orders/{po['id']}").json()["status"] == "ORDERED"
    assert client.get("/api/transactions", params={"type": "RECEIPT"}).json()["total"] == 0


def test_cancel_and_edit_rules(client, make_supplier, make_product):
    s = make_supplier()
    p = make_product()
    po = _create_po(client, s["id"], [{"product_id": p["id"], "quantity": 1, "unit_cost": "1"}])

    r = client.put(
        f"/api/purchase-orders/{po['id']}",
        json={"notes": "rush", "items": [{"product_id": p["id"], "quantity": 4, "unit_cost": "3"}]},
    )
    assert r.status_code == 200
    assert r.json()["total_amount"] == 12.0
    assert r.json()["notes"] == "rush"

    assert client.post(f"/api/purchase-orders/{po['id']}/cancel").json()["status"] == "CANCELLED"
    assert client.post(f"/api/purchase-orders/{po['id']}/receive").status_code == 409
    assert client.put(f"/api/purchase-orders/{po['id']}", json={"notes": "x"}).status_code == 409
    assert client.delete(f"/api/purchase-orders/{po['id']}").status_code == 204


def test_inactive_supplier_cannot_receive_new_po(client, make_supplier, make_product):
    s = make_supplier(is_active=False)
    p = make_product()
    r = client.post(
        "/api/purchase-orders",
        json={"supplier_id": s["id"], "items": [{"product_id": p["id"], "quantity": 1, "unit_cost": "1"}]},
    )
    assert r.status_code == 422
