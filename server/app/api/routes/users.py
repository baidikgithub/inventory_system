from fastapi import APIRouter

from app.api.deps import ERRORS, DbSession, ManagerUser
from app.schemas.auth import UserRead, UserUpdate
from app.services import user_service

# Mounted behind the manager check in app/api/router.py.
router = APIRouter(prefix="/users", tags=["team"], responses=ERRORS)


@router.get("", response_model=list[UserRead])
def list_users(db: DbSession):
    """Everyone with an account, pending approvals first."""
    return user_service.list_users(db)


@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: int, data: UserUpdate, db: DbSession, manager: ManagerUser):
    """Approve or deactivate an account (`is_active`) or change its `role`."""
    return user_service.update_user(db, manager, user_id, data)
