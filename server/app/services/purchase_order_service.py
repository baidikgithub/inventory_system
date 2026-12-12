from uuid import uuid4

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.database import unit_of_work
from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import (
    Product,
    PurchaseOrder,
    PurchaseOrderItem,
    PurchaseOrderStatus,
    Supplier,
    TransactionType,
)
from app.models.base import utcnow
from app.schemas.common import Page, PageParams
from app.schemas.purchase_order import (
    PurchaseOrderCreate,
    PurchaseOrderItemIn,
    PurchaseOrderRead,
    PurchaseOrderReceive,
    PurchaseOrderUpdate,
)
from app.services.search import contains_ci
from app.services.stock_service import apply_movement


def _with_relations(stmt):
    return stmt.options(
        joinedload(PurchaseOrder.supplier),
        selectinload(PurchaseOrder.items).joinedload(PurchaseOrderItem.product),
    )


def _get(db: Session, po_id: int) -> PurchaseOrder:
    po = db.scalars(_with_relations(select(PurchaseOrder)).where(PurchaseOrder.id == po_id)).first()
    if po is None:
        raise NotFoundError(f"Purchase order {po_id} not found")
    return po


def _require_open(po: PurchaseOrder, action: str) -> None:
    if po.status != PurchaseOrderStatus.ORDERED:
        raise ConflictError(f"Cannot {action} purchase order {po.po_number}: status is {po.status.value}")


def _build_items(db: Session, items: list[PurchaseOrderItemIn]) -> list[PurchaseOrderItem]:
    product_ids = [i.product_id for i in items]
    found = set(db.scalars(select(Product.id).where(Product.id.in_(product_ids))).all())
    missing = [pid for pid in product_ids if pid not in found]
    if missing:
        raise NotFoundError("Some products were not found", details={"product_ids": missing})
    return [
        PurchaseOrderItem(product_id=i.product_id, quantity=i.quantity, unit_cost=i.unit_cost)
        for i in items
    ]


def list_purchase_orders(
    db: Session,
    params: PageParams,
    *,
    status: PurchaseOrderStatus | None = None,
    supplier_id: int | None = None,
    q: str | None = None,
) -> Page[PurchaseOrderRead]:
    stmt = select(PurchaseOrder)
    if status is not None:
        stmt = stmt.where(PurchaseOrder.status == status)
    if supplier_id is not None:
        stmt = stmt.where(PurchaseOrder.supplier_id == supplier_id)
    if q:
        stmt = stmt.join(PurchaseOrder.supplier).where(
            contains_ci(PurchaseOrder.po_number, q) | contains_ci(Supplier.name, q)
        )
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        _with_relations(stmt)
        .order_by(PurchaseOrder.order_date.desc(), PurchaseOrder.id.desc())
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return Page(
        items=[PurchaseOrderRead.from_model(po) for po in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def get_purchase_order(db: Session, po_id: int) -> PurchaseOrderRead:
    return PurchaseOrderRead.from_model(_get(db, po_id))


def create_purchase_order(db: Session, data: PurchaseOrderCreate) -> PurchaseOrderRead:
    with unit_of_work(db):
        supplier = db.get(Supplier, data.supplier_id)
        if supplier is None:
            raise NotFoundError(f"Supplier {data.supplier_id} not found")
        if not supplier.is_active:
            raise BusinessRuleError(f"Supplier '{supplier.name}' is inactive")
        po = PurchaseOrder(
            po_number=f"TMP-{uuid4().hex[:12]}",
            supplier_id=data.supplier_id,
            order_date=data.order_date,
            expected_date=data.expected_date,
            notes=data.notes,
            status=PurchaseOrderStatus.ORDERED,
            items=_build_items(db, data.items),
        )
        db.add(po)
        db.flush()
        po.po_number = f"PO-{data.order_date.year}-{po.id:05d}"
    db.expire_all()
    return get_purchase_order(db, po.id)


def update_purchase_order(db: Session, po_id: int, data: PurchaseOrderUpdate) -> PurchaseOrderRead:
    with unit_of_work(db):
        po = _get(db, po_id)
        _require_open(po, "edit")
        changes = data.model_dump(exclude_unset=True, exclude={"items"})
        for key, value in changes.items():
            setattr(po, key, value)
        if po.expected_date and po.expected_date < po.order_date:
            raise BusinessRuleError("expected_date cannot be before order_date")
        if data.items is not None:
            po.items.clear()
            db.flush()
            po.items.extend(_build_items(db, data.items))
    db.expire_all()
    return get_purchase_order(db, po_id)


def receive_purchase_order(
    db: Session, po_id: int, data: PurchaseOrderReceive | None = None
) -> PurchaseOrderRead:
    """Receive every line of a PO in ONE database transaction: all stock goes in, or none does."""
    data = data or PurchaseOrderReceive()
    with unit_of_work(db):
        po = _get(db, po_id)
        _require_open(po, "receive")
        # Conditional status flip guards against two concurrent receives of the same PO.
        flipped = db.execute(
            update(PurchaseOrder)
            .where(PurchaseOrder.id == po_id, PurchaseOrder.status == PurchaseOrderStatus.ORDERED)
            .values(status=PurchaseOrderStatus.RECEIVED, received_at=utcnow())
            .execution_options(synchronize_session=False)
        ).rowcount
        if flipped != 1:
            raise ConflictError(f"Purchase order {po.po_number} was already processed")
        for item in po.items:
            apply_movement(
                db,
                product_id=item.product_id,
                delta=item.quantity,
                txn_type=TransactionType.RECEIPT,
                unit_cost=item.unit_cost,
                supplier_id=po.supplier_id,
                purchase_order_id=po.id,
                reference=data.reference or po.po_number,
                note=data.note,
            )
    db.expire_all()
    return get_purchase_order(db, po_id)


def cancel_purchase_order(db: Session, po_id: int) -> PurchaseOrderRead:
    with unit_of_work(db):
        po = _get(db, po_id)
        _require_open(po, "cancel")
        po.status = PurchaseOrderStatus.CANCELLED
    return get_purchase_order(db, po_id)


def delete_purchase_order(db: Session, po_id: int) -> None:
    with unit_of_work(db):
        po = _get(db, po_id)
        if po.status == PurchaseOrderStatus.RECEIVED:
            raise ConflictError(f"Received purchase order {po.po_number} cannot be deleted")
        db.delete(po)
