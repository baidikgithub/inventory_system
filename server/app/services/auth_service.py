"""Sign-up, sign-in and server-side sessions."""

import threading
import time
from datetime import timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import unit_of_work
from app.core.exceptions import AccountInactiveError, ConflictError, TooManyRequestsError, UnauthorizedError
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    hash_password,
    new_session_token,
    token_digest,
    verify_password,
)
from app.models import User, UserRole, UserSession
from app.models.base import utcnow
from app.schemas.auth import SignInIn, SignUpIn

# ---- brute-force protection: at most 5 failed sign-ins per email per 15 minutes ----------------
# In-memory, so it is per server process; enough for a single-server small-business deployment.
MAX_FAILURES = 5
WINDOW_SECONDS = 15 * 60
_failures: dict[str, list[float]] = {}
_lock = threading.Lock()


def _recent_failures(email: str, now: float) -> list[float]:
    attempts = [t for t in _failures.get(email, []) if now - t < WINDOW_SECONDS]
    _failures[email] = attempts
    return attempts


def _check_throttle(email: str) -> None:
    with _lock:
        attempts = _recent_failures(email, time.monotonic())
        if len(attempts) >= MAX_FAILURES:
            wait = int(WINDOW_SECONDS - (time.monotonic() - attempts[0])) // 60 + 1
            raise TooManyRequestsError(f"Too many failed sign-in attempts. Try again in {wait} minute(s).")


def _record_failure(email: str) -> None:
    with _lock:
        _recent_failures(email, time.monotonic()).append(time.monotonic())


def reset_throttle() -> None:
    with _lock:
        _failures.clear()


# ---- sessions --------------------------------------------------------------------------------
def _start_session(db: Session, user: User) -> str:
    token = new_session_token()
    now = utcnow()
    # Opportunistic clean-up of this user's expired sessions.
    db.execute(delete(UserSession).where(UserSession.user_id == user.id, UserSession.expires_at < now))
    db.add(UserSession(
        user_id=user.id,
        token_hash=token_digest(token),
        expires_at=now + timedelta(days=get_settings().session_days),
    ))
    return token


def sign_up(db: Session, data: SignUpIn) -> tuple[User, str | None]:
    """The very first account becomes the manager and is signed in straight away. Everyone after
    that joins as staff and must be approved by a manager first (no session is started)."""
    with unit_of_work(db):
        if db.scalar(select(User.id).where(User.email == data.email)) is not None:
            raise ConflictError("An account with this email already exists", details={"field": "email"})
        first = db.scalar(select(User.id).limit(1)) is None
        user = User(
            name=data.name,
            email=data.email,
            password_hash=hash_password(data.password),
            role=UserRole.MANAGER if first else UserRole.STAFF,
            is_active=first,
        )
        db.add(user)
        db.flush()
        token = _start_session(db, user) if first else None
    return user, token


def sign_in(db: Session, data: SignInIn) -> tuple[User, str]:
    _check_throttle(data.email)
    user = db.scalar(select(User).where(User.email == data.email))
    # Always run one hash check, so unknown emails are not faster than wrong passwords.
    ok = verify_password(data.password, user.password_hash if user else DUMMY_PASSWORD_HASH)
    if not (user and ok):
        _record_failure(data.email)
        raise UnauthorizedError("Incorrect email or password")
    # Only said after a correct password, so it does not reveal which emails have accounts.
    if not user.is_active:
        raise AccountInactiveError("Your account is not active yet. Ask a manager to approve it.")
    with _lock:
        _failures.pop(data.email, None)
    with unit_of_work(db):
        token = _start_session(db, user)
    return user, token


def user_for_token(db: Session, token: str | None) -> User | None:
    if not token:
        return None
    row = db.execute(
        select(User, UserSession.expires_at)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == token_digest(token))
    ).first()
    if row is None:
        return None
    user, expires_at = row
    if expires_at <= utcnow() or not user.is_active:
        return None
    return user


def sign_out(db: Session, token: str | None) -> None:
    if not token:
        return
    with unit_of_work(db):
        db.execute(delete(UserSession).where(UserSession.token_hash == token_digest(token)))
