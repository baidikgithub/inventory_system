from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, build_engine, get_db
from app.main import create_app


@pytest.fixture
def engine():
    # In-memory SQLite shared across threads (TestClient runs the app in another thread).
    eng = build_engine("sqlite://", poolclass=StaticPool)
    import app.models  # noqa: F401

    Base.metadata.create_all(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def db(engine) -> Iterator[Session]:
    SessionTest = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with SessionTest() as session:
        yield session


@pytest.fixture(autouse=True)
def _reset_sign_in_throttle():
    from app.services import auth_service

    auth_service.reset_throttle()
    yield
    auth_service.reset_throttle()


@pytest.fixture
def make_client(engine):
    """Build TestClients on the shared in-memory database. Each has its own cookie jar."""
    SessionTest = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def _get_db():
        session = SessionTest()
        try:
            yield session
        finally:
            session.close()

    app = create_app(create_tables=False)
    app.dependency_overrides[get_db] = _get_db
    clients: list[TestClient] = []

    def _make() -> TestClient:
        c = TestClient(app)
        c.__enter__()
        clients.append(c)
        return c

    yield _make
    for c in clients:
        c.__exit__(None, None, None)


TEST_PASSWORD = "testpass123"


@pytest.fixture
def anon_client(make_client) -> TestClient:
    """Not signed in."""
    return make_client()


@pytest.fixture
def client(make_client) -> TestClient:
    """Signed in as the first account, which is the manager (the session cookie is kept)."""
    c = make_client()
    r = c.post("/api/auth/signup", json={"name": "Test User", "email": "tester@example.com", "password": TEST_PASSWORD})
    assert r.status_code == 201, r.text
    return c


# ---- small factories -------------------------------------------------------------------------


@pytest.fixture
def make_supplier(client):
    counter = {"n": 0}

    def _make(**overrides):
        counter["n"] += 1
        body = {"name": f"Supplier {counter['n']}", "email": f"s{counter['n']}@example.com"} | overrides
        r = client.post("/api/suppliers", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def make_category(client):
    counter = {"n": 0}

    def _make(**overrides):
        counter["n"] += 1
        r = client.post("/api/categories", json={"name": f"Category {counter['n']}"} | overrides)
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def make_product(client):
    counter = {"n": 0}

    def _make(**overrides):
        counter["n"] += 1
        body = {
            "sku": f"SKU-{counter['n']:03d}",
            "name": f"Product {counter['n']}",
            "unit_price": "10.00",
            "reorder_level": 5,
        } | overrides
        r = client.post("/api/products", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def staff_client(client, make_client) -> TestClient:
    """Signed in as a staff member: signs up, is approved by the manager (`client`), signs in."""
    c = make_client()
    body = {"name": "Sam Staff", "email": "staff@example.com", "password": TEST_PASSWORD}
    r = c.post("/api/auth/signup", json=body)
    assert r.status_code == 201 and r.json()["signed_in"] is False, r.text
    r = client.patch(f"/api/users/{r.json()['id']}", json={"is_active": True})
    assert r.status_code == 200, r.text
    r = c.post("/api/auth/signin", json={"email": body["email"], "password": TEST_PASSWORD})
    assert r.status_code == 200, r.text
    return c
