from fastapi import APIRouter, status

from app.api.deps import ERRORS, MANAGER_ONLY, DbSession, Paging
from app.schemas.common import Page
from app.schemas.product import ProductCreate, ProductRead, ProductSort, ProductUpdate, StockStatus
from app.schemas.stock import TransactionRead
from app.services import product_service, stock_service

router = APIRouter(prefix="/products", tags=["products"], responses=ERRORS)


@router.get("", response_model=Page[ProductRead])
def list_products(
    db: DbSession,
    paging: Paging,
    q: str | None = None,
    category_id: int | None = None,
    supplier_id: int | None = None,
    stock_status: StockStatus = "all",
    is_active: bool | None = None,
    sort: ProductSort = "name",
):
    return product_service.list_products(
        db,
        paging,
        q=q,
        category_id=category_id,
        supplier_id=supplier_id,
        stock_status=stock_status,
        is_active=is_active,
        sort=sort,
    )


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED, dependencies=MANAGER_ONLY)
def create_product(data: ProductCreate, db: DbSession):
    return product_service.create_product(db, data)


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: DbSession):
    return product_service.get_product(db, product_id)


@router.put("/{product_id}", response_model=ProductRead, dependencies=MANAGER_ONLY)
def update_product(product_id: int, data: ProductUpdate, db: DbSession):
    return product_service.update_product(db, product_id, data)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=MANAGER_ONLY)
def delete_product(product_id: int, db: DbSession):
    product_service.delete_product(db, product_id)


@router.get("/{product_id}/transactions", response_model=Page[TransactionRead])
def product_transactions(product_id: int, db: DbSession, paging: Paging):
    product_service.get_product(db, product_id)  # 404 if missing
    return stock_service.list_transactions(db, paging, product_id=product_id)
