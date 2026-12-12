import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import InsufficientStockError
from app.models import Product, StockTransaction, TransactionType
from app.services.stock_service import apply_movement


def test_receipt_increases_stock_and_logs(client, make_product, make_supplier):
    sup = make_supplier()
    p = make_product()
    r = client.post(
        "/api/stock/receipts",
        json={"product_id": p["id"], "quantity": 20, "unit_cost": "4.25", "supplier_id": sup["id"],
              "reference": "INV-1"},
    )
    assert r.status_code == 201, r.text
    txn = r.json()
    assert txn["type"] == "RECEIPT"
    assert txn["quantity"] == 20
    assert txn["balance_after"] == 20
    assert txn["supplier_name"] == sup["name"]
    assert client.get(f"/api/products/{p['id']}").json()["quantity_on_hand"] == 20


def test_issue_decreases_stock(client, make_product):
    p = make_product(initial_quantity=10)
    r = client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": 4})
    assert r.status_code == 201
    assert r.json()["quantity"] == -4
    assert r.json()["balance_after"] == 6


def test_issue_more_than_available_is_rejected(client, make_product):
    p = make_product(initial_quantity=3)
    r = client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": 4})
    assert r.status_code == 409
    err = r.json()["error"]
    assert err["code"] == "insufficient_stock"
    assert err["details"] == {"product_id": p["id"], "sku": p["sku"], "available": 3, "requested": 4}
    # Nothing changed, nothing logged beyond the opening balance.
    assert client.get(f"/api/products/{p['id']}").json()["quantity_on_hand"] == 3
    assert client.get(f"/api/products/{p['id']}/transactions").json()["total"] == 1


def test_issue_exact_stock_reaches_zero(client, make_product):
    p = make_product(initial_quantity=5)
    r = client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": 5})
    assert r.status_code == 201
    assert r.json()["balance_after"] == 0


def test_negative_adjustment_below_zero_rejected(client, make_product):
    p = make_product(initial_quantity=2)
    r = client.post("/api/stock/adjustments", json={"product_id": p["id"], "quantity": -3, "note": "stock take"})
    assert r.status_code == 409


def test_adjustment_requires_reason_and_non_zero(client, make_product):
    p = make_product(initial_quantity=2)
    assert client.post("/api/stock/adjustments", json={"product_id": p["id"], "quantity": 1}).status_code == 422
    r = client.post("/api/stock/adjustments", json={"product_id": p["id"], "quantity": 0, "note": "nothing"})
    assert r.status_code == 422


@pytest.mark.parametrize("qty", [0, -1])
def test_non_positive_quantities_rejected(client, make_product, qty):
    p = make_product(initial_quantity=5)
    assert client.post("/api/stock/receipts", json={"product_id": p["id"], "quantity": qty}).status_code == 422
    assert client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": qty}).status_code == 422


def test_inactive_product_cannot_be_issued(client, make_product):
    p = make_product(initial_quantity=5, is_active=False)
    r = client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": 1})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "business_rule_violation"


def test_unknown_product_404(client):
    r = client.post("/api/stock/issues", json={"product_id": 12345, "quantity": 1})
    assert r.status_code == 404


def test_apply_movement_is_atomic_with_caller_transaction(db):
    """A failure later in the same unit of work rolls back earlier movements."""
    p = Product(sku="ATOM", name="Atomic", quantity_on_hand=5)
    db.add(p)
    db.commit()

    apply_movement(db, product_id=p.id, delta=-2, txn_type=TransactionType.ISSUE)
    with pytest.raises(InsufficientStockError):
        apply_movement(db, product_id=p.id, delta=-10, txn_type=TransactionType.ISSUE)
    db.rollback()

    db.refresh(p)
    assert p.quantity_on_hand == 5
    assert db.scalar(select(func.count(StockTransaction.id))) == 0


def test_database_check_constraint_blocks_negative_stock(db):
    """Even code that bypasses the service cannot store negative stock."""
    p = Product(sku="NEG", name="Negative", quantity_on_hand=1)
    db.add(p)
    db.commit()
    p.quantity_on_hand = -1
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()


def test_transaction_history_filters(client, make_product):
    a = make_product(sku="AAA", initial_quantity=10)
    b = make_product(sku="BBB", initial_quantity=10)
    client.post("/api/stock/issues", json={"product_id": a["id"], "quantity": 1, "reference": "REQ-42"})
    client.post("/api/stock/receipts", json={"product_id": b["id"], "quantity": 5})

    all_txns = client.get("/api/transactions").json()
    assert all_txns["total"] == 4
    # Newest first.
    assert all_txns["items"][0]["type"] == "RECEIPT"

    issues = client.get("/api/transactions", params={"type": "ISSUE"}).json()
    assert issues["total"] == 1 and issues["items"][0]["product_sku"] == "AAA"

    by_ref = client.get("/api/transactions", params={"q": "req-42"}).json()
    assert by_ref["total"] == 1

    by_product = client.get("/api/transactions", params={"product_id": b["id"]}).json()
    assert by_product["total"] == 2
