from fastapi import APIRouter, status

from app.api.deps import ERRORS, MANAGER_ONLY, DbSession, Paging
from app.schemas.common import Page
from app.schemas.supplier import SupplierCreate, SupplierRead, SupplierUpdate
from app.services import supplier_service

router = APIRouter(prefix="/suppliers", tags=["suppliers"], responses=ERRORS)


@router.get("", response_model=Page[SupplierRead])
def list_suppliers(db: DbSession, paging: Paging, q: str | None = None, is_active: bool | None = None):
    return supplier_service.list_suppliers(db, paging, q=q, is_active=is_active)


@router.post("", response_model=SupplierRead, status_code=status.HTTP_201_CREATED, dependencies=MANAGER_ONLY)
def create_supplier(data: SupplierCreate, db: DbSession):
    return supplier_service.create_supplier(db, data)


@router.get("/{supplier_id}", response_model=SupplierRead)
def get_supplier(supplier_id: int, db: DbSession):
    return supplier_service.get_supplier(db, supplier_id)


@router.put("/{supplier_id}", response_model=SupplierRead, dependencies=MANAGER_ONLY)
def update_supplier(supplier_id: int, data: SupplierUpdate, db: DbSession):
    return supplier_service.update_supplier(db, supplier_id, data)


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=MANAGER_ONLY)
def delete_supplier(supplier_id: int, db: DbSession):
    supplier_service.delete_supplier(db, supplier_id)
