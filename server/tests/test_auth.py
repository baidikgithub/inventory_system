from datetime import timedelta

from sqlalchemy import select, update

from app.models import User, UserSession
from app.models.base import utcnow

SIGNUP = {"name": "Asha Rao", "email": "Asha@Example.com", "password": "s3cret-pass"}


def test_signup_signs_in_with_httponly_cookie(anon_client):
    r = anon_client.post("/api/auth/signup", json=SIGNUP)
    assert r.status_code == 201, r.text
    assert r.json()["email"] == "asha@example.com"  # normalised
    assert "password" not in r.text and "hash" not in r.text
    cookie = r.headers["set-cookie"].lower()
    assert "sk_session=" in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert anon_client.get("/api/auth/me").json()["name"] == "Asha Rao"
    assert anon_client.get("/api/dashboard/summary").status_code == 200


def test_password_is_stored_hashed(anon_client, db):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    stored = db.scalar(select(User.password_hash))
    assert stored.startswith("scrypt$") and SIGNUP["password"] not in stored


def test_duplicate_email_is_rejected_case_insensitively(anon_client, make_client):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    r = make_client().post("/api/auth/signup", json=SIGNUP | {"email": "ASHA@example.COM"})
    assert r.status_code == 409
    assert r.json()["error"]["details"] == {"field": "email"}


def test_signup_validation(anon_client):
    for bad in [
        {"password": "short1"},  # too short
        {"password": "onlyletters"},  # no digit
        {"password": "12345678"},  # no letter
        {"email": "not-an-email"},
        {"name": ""},
    ]:
        r = anon_client.post("/api/auth/signup", json=SIGNUP | bad)
        assert r.status_code == 422, bad
        assert r.json()["error"]["code"] == "validation_error"


def test_protected_routes_require_sign_in(anon_client):
    for method, path in [
        ("get", "/api/dashboard/summary"),
        ("get", "/api/products"),
        ("post", "/api/stock/issues"),
        ("get", "/api/transactions"),
        ("get", "/api/auth/me"),
    ]:
        r = getattr(anon_client, method)(path)
        assert r.status_code == 401, path
        assert r.json()["error"]["code"] == "unauthorized"
    assert anon_client.get("/api/health").status_code == 200


def test_signin_and_generic_error_messages(anon_client, make_client):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    c = make_client()
    wrong_pw = c.post("/api/auth/signin", json={"email": SIGNUP["email"], "password": "nope-nope1"})
    no_user = c.post("/api/auth/signin", json={"email": "ghost@example.com", "password": "nope-nope1"})
    assert wrong_pw.status_code == no_user.status_code == 401
    # Same message either way: the response does not reveal which emails have accounts.
    assert wrong_pw.json()["error"]["message"] == no_user.json()["error"]["message"]

    ok = c.post("/api/auth/signin", json={"email": "asha@EXAMPLE.com", "password": SIGNUP["password"]})
    assert ok.status_code == 200
    assert c.get("/api/products").status_code == 200


def test_signout_revokes_the_session_server_side(anon_client, make_client):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    stolen = anon_client.cookies.get("sk_session")
    assert anon_client.post("/api/auth/signout").status_code == 204
    assert anon_client.get("/api/auth/me").status_code == 401
    # Replaying the old cookie value elsewhere no longer works either.
    other = make_client()
    other.cookies.set("sk_session", stolen)
    assert other.get("/api/auth/me").status_code == 401


def test_expired_session_is_rejected(anon_client, db):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    db.execute(update(UserSession).values(expires_at=utcnow() - timedelta(minutes=1)))
    db.commit()
    assert anon_client.get("/api/auth/me").status_code == 401


def test_deactivated_user_cannot_sign_in_or_use_session(anon_client, make_client, db):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    db.execute(update(User).values(is_active=False))
    db.commit()
    assert anon_client.get("/api/auth/me").status_code == 401
    r = make_client().post("/api/auth/signin", json={"email": SIGNUP["email"], "password": SIGNUP["password"]})
    # Told only after the correct password, so it does not reveal which emails exist.
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "account_inactive"


def test_repeated_failures_are_throttled(anon_client, make_client):
    anon_client.post("/api/auth/signup", json=SIGNUP)
    c = make_client()
    for _ in range(5):
        assert c.post("/api/auth/signin", json={"email": SIGNUP["email"], "password": "wrong-pass1"}).status_code == 401
    # Even the right password is refused while throttled.
    r = c.post("/api/auth/signin", json={"email": SIGNUP["email"], "password": SIGNUP["password"]})
    assert r.status_code == 429
    assert r.json()["error"]["code"] == "too_many_requests"
