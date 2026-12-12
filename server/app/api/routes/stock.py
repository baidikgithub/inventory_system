from datetime import datetime

from fastapi import APIRouter, status

from app.api.deps import ERRORS, MANAGER_ONLY, DbSession, Paging
from app.models import TransactionType
from app.schemas.common import Page
from app.schemas.stock import (
    StockAdjustmentCreate,
    StockIssueCreate,
    StockReceiptCreate,
    TransactionRead,
)
from app.services import stock_service

router = APIRouter(tags=["stock"], responses=ERRORS)


@router.post("/stock/receipts", response_model=TransactionRead, status_code=status.HTTP_201_CREATED)
def receive_stock(data: StockReceiptCreate, db: DbSession):
    """Goods in: increases stock."""
    return stock_service.receive_stock(db, data)


@router.post("/stock/issues", response_model=TransactionRead, status_code=status.HTTP_201_CREATED)
def issue_stock(data: StockIssueCreate, db: DbSession):
    """Goods out: decreases stock. Rejected with 409 if it would make stock negative."""
    return stock_service.issue_stock(db, data)


@router.post(
    "/stock/adjustments",
    response_model=TransactionRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=MANAGER_ONLY,
)
def adjust_stock(data: StockAdjustmentCreate, db: DbSession):
    """Stock-take correction (signed quantity). Managers only; a reason note is required."""
    return stock_service.adjust_stock(db, data)


@router.get("/transactions", response_model=Page[TransactionRead], tags=["transactions"])
def list_transactions(
    db: DbSession,
    paging: Paging,
    product_id: int | None = None,
    type: TransactionType | None = None,
    supplier_id: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    q: str | None = None,
):
    return stock_service.list_transactions(
        db,
        paging,
        product_id=product_id,
        txn_type=type,
        supplier_id=supplier_id,
        date_from=date_from,
        date_to=date_to,
        q=q,
    )
