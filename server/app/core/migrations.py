"""Small, idempotent schema upgrades for databases created before a column existed.

`create_all` creates missing tables but never alters existing ones. Each step here checks the live
schema first, so running it on every start-up is safe.
"""

from sqlalchemy import inspect, select, text, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session


def upgrade(engine: Engine) -> None:
    _add_user_role(engine)


def _add_user_role(engine: Engine) -> None:
    from app.models import User, UserRole

    insp = inspect(engine)
    if not insp.has_table("users"):
        return
    if "role" not in {c["name"] for c in insp.get_columns("users")}:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'STAFF'"))

    # Every installation needs a manager: promote the earliest active account if there is none.
    with Session(engine) as db:
        has_manager = db.scalar(select(User.id).where(User.role == UserRole.MANAGER).limit(1))
        if has_manager is None:
            first = db.scalar(select(User.id).where(User.is_active.is_(True)).order_by(User.id).limit(1))
            if first is not None:
                db.execute(update(User).where(User.id == first).values(role=UserRole.MANAGER))
                db.commit()
