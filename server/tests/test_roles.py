"""Manager vs staff access. Managers can do everything; staff can view, receive and issue."""

import pytest
from sqlalchemy import create_engine, text

from tests.conftest import TEST_PASSWORD


def test_first_account_is_manager_later_ones_wait_for_approval(client, make_client):
    me = client.get("/api/auth/me").json()
    assert me["role"] == "MANAGER" and me["is_active"] is True

    newcomer = make_client()
    r = newcomer.post("/api/auth/signup", json={"name": "New Hire", "email": "new@example.com", "password": TEST_PASSWORD})
    assert r.status_code == 201
    assert r.json()["role"] == "STAFF" and r.json()["is_active"] is False and r.json()["signed_in"] is False
    assert "set-cookie" not in r.headers  # not signed in
    assert newcomer.get("/api/auth/me").status_code == 401

    blocked = newcomer.post("/api/auth/signin", json={"email": "new@example.com", "password": TEST_PASSWORD})
    assert blocked.status_code == 403 and blocked.json()["error"]["code"] == "account_inactive"

    client.patch(f"/api/users/{r.json()['id']}", json={"is_active": True})
    assert newcomer.post("/api/auth/signin", json={"email": "new@example.com", "password": TEST_PASSWORD}).status_code == 200
    assert newcomer.get("/api/auth/me").json()["role"] == "STAFF"


def test_staff_can_view_receive_and_issue(staff_client, client, make_product):
    p = make_product(initial_quantity=10)  # created by the manager fixture
    assert staff_client.get("/api/dashboard/summary").status_code == 200
    assert staff_client.get("/api/products").status_code == 200
    assert staff_client.get(f"/api/products/{p['id']}/transactions").status_code == 200
    assert staff_client.get("/api/transactions").status_code == 200
    # Lookups their stock form needs.
    assert staff_client.get("/api/suppliers").status_code == 200
    assert staff_client.get("/api/categories").status_code == 200
    assert staff_client.post("/api/stock/receipts", json={"product_id": p["id"], "quantity": 5}).status_code == 201
    assert staff_client.post("/api/stock/issues", json={"product_id": p["id"], "quantity": 3}).status_code == 201


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("post", "/api/products", {"sku": "X-1", "name": "X", "unit_price": "1"}),
        ("put", "/api/products/{pid}", {"name": "Renamed"}),
        ("delete", "/api/products/{pid}", None),
        ("post", "/api/stock/adjustments", {"product_id": "{pid}", "quantity": -1, "note": "stock take"}),
        ("post", "/api/suppliers", {"name": "Sneaky Supplies"}),
        ("post", "/api/categories", {"name": "Sneaky"}),
        ("get", "/api/purchase-orders", None),
        ("post", "/api/purchase-orders", {"supplier_id": 1, "items": [{"product_id": 1, "quantity": 1, "unit_cost": "1"}]}),
        ("get", "/api/users", None),
        ("patch", "/api/users/1", {"role": "STAFF"}),
    ],
)
def test_staff_is_refused_manager_actions(staff_client, make_product, method, path, body):
    pid = make_product(initial_quantity=5)["id"]
    path = path.format(pid=pid)
    if body and body.get("product_id") == "{pid}":
        body = body | {"product_id": pid}
    kwargs = {"json": body} if body is not None else {}
    r = getattr(staff_client, method)(path, **kwargs)
    assert r.status_code == 403, (method, path, r.text)
    assert r.json()["error"]["code"] == "forbidden"


def test_manager_manages_the_team(client, staff_client):
    users = client.get("/api/users").json()
    me = next(u for u in users if u["role"] == "MANAGER")
    staff = next(u for u in users if u["email"] == "staff@example.com")

    # Cannot lock yourself out.
    for change in ({"role": "STAFF"}, {"is_active": False}):
        r = client.patch(f"/api/users/{me['id']}", json=change)
        assert r.status_code == 422, change

    # Promote, then demote.
    assert client.patch(f"/api/users/{staff['id']}", json={"role": "MANAGER"}).json()["role"] == "MANAGER"
    assert staff_client.get("/api/purchase-orders").status_code == 200
    client.patch(f"/api/users/{staff['id']}", json={"role": "STAFF"})
    assert staff_client.get("/api/purchase-orders").status_code == 403

    # Deactivating signs them out immediately.
    assert client.patch(f"/api/users/{staff['id']}", json={"is_active": False}).status_code == 200
    assert staff_client.get("/api/auth/me").status_code == 401


def test_migration_adds_role_and_promotes_first_user(tmp_path):
    from app.core.database import build_engine, init_db

    url = f"sqlite:///{tmp_path / 'old.db'}"
    # A users table as it existed before roles were added.
    raw = create_engine(url)
    with raw.begin() as conn:
        conn.execute(text(
            "CREATE TABLE users (id INTEGER PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(255) NOT NULL UNIQUE, "
            "password_hash VARCHAR(255) NOT NULL, is_active BOOLEAN NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)"
        ))
        conn.execute(text(
            "INSERT INTO users VALUES (1, 'Owner', 'owner@example.com', 'x', 1, '2026-01-01', '2026-01-01'),"
            " (2, 'Helper', 'helper@example.com', 'x', 1, '2026-01-02', '2026-01-02')"
        ))
    raw.dispose()

    eng = build_engine(url)
    init_db(eng)
    init_db(eng)  # idempotent
    with eng.connect() as conn:
        roles = dict(conn.execute(text("SELECT email, role FROM users ORDER BY id")).all())
    eng.dispose()
    assert roles == {"owner@example.com": "MANAGER", "helper@example.com": "STAFF"}
