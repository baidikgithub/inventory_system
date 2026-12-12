"""Stock movements. Every change to quantity_on_hand goes through `apply_movement`.

Negative stock is prevented in three layers:
1. Request validation: receipt/issue quantities must be > 0.
2. A conditional, atomic UPDATE ... WHERE quantity_on_hand + delta >= 0. Two concurrent issues
   cannot both succeed against the same stock, because the database row lock serializes them and
   the second one re-checks the condition.
3. A CHECK (quantity_on_hand >= 0) constraint on the products table.
"""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.core.database import unit_of_work
from app.core.exceptions import BusinessRuleError, InsufficientStockError, NotFoundError
from app.models import Product, PurchaseOrder, StockTransaction, Supplier, TransactionType
from app.schemas.common import Page, PageParams
from app.services.search import contains_ci
from app.schemas.stock import (
    StockAdjustmentCreate,
    StockIssueCreate,
    StockReceiptCreate,
    TransactionRead,
)


def apply_movement(
    db: Session,
    *,
    product_id: int,
    delta: int,
    txn_type: TransactionType,
    unit_cost: Decimal | None = None,
    supplier_id: int | None = None,
    purchase_order_id: int | None = None,
    reference: str | None = None,
    note: str | None = None,
) -> StockTransaction:
    """Change stock and write the ledger row. Does NOT commit: the caller owns the transaction."""
    if delta == 0:
        raise BusinessRuleError("Quantity change must not be zero")

    result = db.execute(
        update(Product)
        .where(Product.id == product_id, Product.quantity_on_hand + delta >= 0)
        .values(quantity_on_hand=Product.quantity_on_hand + delta)
        .returning(Product.quantity_on_hand)
        .execution_options(synchronize_session=False)
    )
    new_balance = result.scalar_one_or_none()

    if new_balance is None:
        product = db.get(Product, product_id)
        if product is None:
            raise NotFoundError(f"Product {product_id} not found")
        db.refresh(product)  # report the current balance, not a value cached earlier in the session
        raise InsufficientStockError(
            f"Insufficient stock for {product.sku}: available {product.quantity_on_hand}, "
            f"requested {abs(delta)}",
            details={
                "product_id": product.id,
                "sku": product.sku,
                "available": product.quantity_on_hand,
                "requested": abs(delta),
            },
        )

    txn = StockTransaction(
        product_id=product_id,
        type=txn_type,
        quantity=delta,
        balance_after=new_balance,
        unit_cost=unit_cost,
        supplier_id=supplier_id,
        purchase_order_id=purchase_order_id,
        reference=reference,
        note=note,
    )
    db.add(txn)
    db.flush()
    # Keep any already-loaded Product instance in step with the row we just changed.
    loaded = db.get(Product, product_id)
    if loaded is not None:
        db.refresh(loaded)
    return txn


def _require_active_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFoundError(f"Product {product_id} not found")
    if not product.is_active:
        raise BusinessRuleError(f"Product {product.sku} is inactive")
    return product


def _load_txn(db: Session, txn_id: int) -> TransactionRead:
    txn = db.scalars(
        select(StockTransaction)
        .options(
            joinedload(StockTransaction.product),
            joinedload(StockTransaction.supplier),
            joinedload(StockTransaction.purchase_order),
        )
        .where(StockTransaction.id == txn_id)
    ).one()
    return TransactionRead.from_model(txn)


def receive_stock(db: Session, data: StockReceiptCreate) -> TransactionRead:
    with unit_of_work(db):
        product = _require_active_product(db, data.product_id)
        supplier_id = data.supplier_id or product.supplier_id
        if supplier_id is not None and db.get(Supplier, supplier_id) is None:
            raise NotFoundError(f"Supplier {supplier_id} not found")
        txn = apply_movement(
            db,
            product_id=product.id,
            delta=data.quantity,
            txn_type=TransactionType.RECEIPT,
            unit_cost=data.unit_cost,
            supplier_id=supplier_id,
            reference=data.reference,
            note=data.note,
        )
    return _load_txn(db, txn.id)


def issue_stock(db: Session, data: StockIssueCreate) -> TransactionRead:
    with unit_of_work(db):
        product = _require_active_product(db, data.product_id)
        txn = apply_movement(
            db,
            product_id=product.id,
            delta=-data.quantity,
            txn_type=TransactionType.ISSUE,
            reference=data.reference,
            note=data.note,
        )
    return _load_txn(db, txn.id)


def adjust_stock(db: Session, data: StockAdjustmentCreate) -> TransactionRead:
    with unit_of_work(db):
        if db.get(Product, data.product_id) is None:
            raise NotFoundError(f"Product {data.product_id} not found")
        txn = apply_movement(
            db,
            product_id=data.product_id,
            delta=data.quantity,
            txn_type=TransactionType.ADJUSTMENT,
            reference=data.reference,
            note=data.note,
        )
    return _load_txn(db, txn.id)


def list_transactions(
    db: Session,
    params: PageParams,
    *,
    product_id: int | None = None,
    txn_type: TransactionType | None = None,
    supplier_id: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    q: str | None = None,
) -> Page[TransactionRead]:
    stmt = select(StockTransaction).join(StockTransaction.product)
    if product_id is not None:
        stmt = stmt.where(StockTransaction.product_id == product_id)
    if txn_type is not None:
        stmt = stmt.where(StockTransaction.type == txn_type)
    if supplier_id is not None:
        stmt = stmt.where(StockTransaction.supplier_id == supplier_id)
    if date_from is not None:
        stmt = stmt.where(StockTransaction.created_at >= date_from)
    if date_to is not None:
        stmt = stmt.where(StockTransaction.created_at <= date_to)
    if q:
        stmt = stmt.where(
            or_(
                contains_ci(Product.sku, q),
                contains_ci(Product.name, q),
                contains_ci(StockTransaction.reference, q),
                contains_ci(StockTransaction.note, q),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.options(
            joinedload(StockTransaction.product),
            joinedload(StockTransaction.supplier),
            joinedload(StockTransaction.purchase_order).load_only(PurchaseOrder.po_number),
        )
        .order_by(StockTransaction.created_at.desc(), StockTransaction.id.desc())
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return Page(
        items=[TransactionRead.from_model(t) for t in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )
