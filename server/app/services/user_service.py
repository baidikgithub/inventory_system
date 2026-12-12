"""Team management for managers: approve sign-ups, change roles, deactivate accounts."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import unit_of_work
from app.core.exceptions import BusinessRuleError, NotFoundError
from app.models import User, UserSession
from app.schemas.auth import UserRead, UserUpdate


def list_users(db: Session) -> list[UserRead]:
    # Pending approvals first, then everyone else alphabetically.
    users = db.scalars(select(User).order_by(User.is_active, User.name)).all()
    return [UserRead.model_validate(u) for u in users]


def update_user(db: Session, acting: User, user_id: int, data: UserUpdate) -> UserRead:
    with unit_of_work(db):
        user = db.get(User, user_id)
        if user is None:
            raise NotFoundError(f"User {user_id} not found")
        changes = data.model_dump(exclude_unset=True, exclude_none=True)
        # A manager cannot lock themselves out; this also guarantees one active manager remains.
        if user.id == acting.id and (
            changes.get("role", user.role) != user.role or changes.get("is_active") is False
        ):
            raise BusinessRuleError("You cannot change your own role or deactivate your own account")
        for key, value in changes.items():
            setattr(user, key, value)
        if changes.get("is_active") is False:
            # Sign them out everywhere immediately.
            db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    db.refresh(user)
    return UserRead.model_validate(user)
