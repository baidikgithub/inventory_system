from fastapi import APIRouter, status

from app.api.deps import ERRORS, MANAGER_ONLY, DbSession
from app.schemas.category import CategoryCreate, CategoryRead, CategoryUpdate
from app.services import category_service

router = APIRouter(prefix="/categories", tags=["categories"], responses=ERRORS)


@router.get("", response_model=list[CategoryRead])
def list_categories(db: DbSession, q: str | None = None):
    return category_service.list_categories(db, q)


@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED, dependencies=MANAGER_ONLY)
def create_category(data: CategoryCreate, db: DbSession):
    return category_service.create_category(db, data)


@router.get("/{category_id}", response_model=CategoryRead)
def get_category(category_id: int, db: DbSession):
    return category_service.get_category(db, category_id)


@router.put("/{category_id}", response_model=CategoryRead, dependencies=MANAGER_ONLY)
def update_category(category_id: int, data: CategoryUpdate, db: DbSession):
    return category_service.update_category(db, category_id, data)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=MANAGER_ONLY)
def delete_category(category_id: int, db: DbSession):
    category_service.delete_category(db, category_id)
