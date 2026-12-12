from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import Product, PurchaseOrder, PurchaseOrderStatus, StockTransaction, Supplier
from app.schemas.dashboard import DashboardSummary, LowStockItem
from app.schemas.stock import TransactionRead


def get_summary(db: Session, low_stock_limit: int = 10, recent_limit: int = 10) -> DashboardSummary:
    active = Product.is_active.is_(True)
    low = Product.quantity_on_hand <= Product.reorder_level

    total_products = db.scalar(select(func.count(Product.id))) or 0
    active_products = db.scalar(select(func.count(Product.id)).where(active)) or 0
    total_suppliers = db.scalar(select(func.count(Supplier.id)).where(Supplier.is_active.is_(True))) or 0
    total_units = db.scalar(select(func.coalesce(func.sum(Product.quantity_on_hand), 0)).where(active)) or 0
    stock_value = db.scalar(
        select(func.coalesce(func.sum(Product.quantity_on_hand * Product.unit_price), 0)).where(active)
    )
    low_count = db.scalar(select(func.count(Product.id)).where(active, low)) or 0
    out_count = db.scalar(select(func.count(Product.id)).where(active, Product.quantity_on_hand == 0)) or 0
    open_pos = (
        db.scalar(
            select(func.count(PurchaseOrder.id)).where(PurchaseOrder.status == PurchaseOrderStatus.ORDERED)
        )
        or 0
    )

    low_products = db.scalars(
        select(Product)
        .options(joinedload(Product.supplier))
        .where(active, low)
        # Most urgent first: biggest shortfall relative to the reorder level.
        .order_by((Product.reorder_level - Product.quantity_on_hand).desc(), Product.name)
        .limit(low_stock_limit)
    ).all()

    recent = db.scalars(
        select(StockTransaction)
        .options(
            joinedload(StockTransaction.product),
            joinedload(StockTransaction.supplier),
            joinedload(StockTransaction.purchase_order),
        )
        .order_by(StockTransaction.created_at.desc(), StockTransaction.id.desc())
        .limit(recent_limit)
    ).all()

    return DashboardSummary(
        total_products=total_products,
        active_products=active_products,
        total_suppliers=total_suppliers,
        total_stock_units=int(total_units),
        total_stock_value=Decimal(str(stock_value or 0)).quantize(Decimal("0.01")),
        low_stock_count=low_count,
        out_of_stock_count=out_count,
        open_purchase_orders=open_pos,
        low_stock_items=[
            LowStockItem(
                id=p.id,
                sku=p.sku,
                name=p.name,
                quantity_on_hand=p.quantity_on_hand,
                reorder_level=p.reorder_level,
                shortfall=max(p.reorder_level - p.quantity_on_hand, 0),
                unit=p.unit,
                supplier_name=p.supplier.name if p.supplier else None,
            )
            for p in low_products
        ],
        recent_transactions=[TransactionRead.from_model(t) for t in recent],
    )
