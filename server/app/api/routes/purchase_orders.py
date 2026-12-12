from fastapi import APIRouter, status

from app.api.deps import ERRORS, DbSession, Paging
from app.models import PurchaseOrderStatus
from app.schemas.common import Page
from app.schemas.purchase_order import (
    PurchaseOrderCreate,
    PurchaseOrderRead,
    PurchaseOrderReceive,
    PurchaseOrderUpdate,
)
from app.services import purchase_order_service as service

router = APIRouter(prefix="/purchase-orders", tags=["purchase orders"], responses=ERRORS)


@router.get("", response_model=Page[PurchaseOrderRead])
def list_purchase_orders(
    db: DbSession,
    paging: Paging,
    status: PurchaseOrderStatus | None = None,
    supplier_id: int | None = None,
    q: str | None = None,
):
    return service.list_purchase_orders(db, paging, status=status, supplier_id=supplier_id, q=q)


@router.post("", response_model=PurchaseOrderRead, status_code=status.HTTP_201_CREATED)
def create_purchase_order(data: PurchaseOrderCreate, db: DbSession):
    return service.create_purchase_order(db, data)


@router.get("/{po_id}", response_model=PurchaseOrderRead)
def get_purchase_order(po_id: int, db: DbSession):
    return service.get_purchase_order(db, po_id)


@router.put("/{po_id}", response_model=PurchaseOrderRead)
def update_purchase_order(po_id: int, data: PurchaseOrderUpdate, db: DbSession):
    return service.update_purchase_order(db, po_id, data)


@router.post("/{po_id}/receive", response_model=PurchaseOrderRead)
def receive_purchase_order(po_id: int, db: DbSession, data: PurchaseOrderReceive | None = None):
    """Receive all lines into stock atomically and mark the PO as RECEIVED."""
    return service.receive_purchase_order(db, po_id, data)


@router.post("/{po_id}/cancel", response_model=PurchaseOrderRead)
def cancel_purchase_order(po_id: int, db: DbSession):
    return service.cancel_purchase_order(db, po_id)


@router.delete("/{po_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_purchase_order(po_id: int, db: DbSession):
    service.delete_purchase_order(db, po_id)
