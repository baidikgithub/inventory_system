"""Load sample data. Goes through the service layer so every stock change has a ledger entry.

Usage (from the server/ folder):
    python -m scripts.seed           # add sample data to an empty database
    python -m scripts.seed --reset   # drop and recreate the inventory tables first (keeps user accounts)
"""

import argparse
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine, init_db
from app.models import Product
from app.schemas.category import CategoryCreate
from app.schemas.product import ProductCreate
from app.schemas.purchase_order import PurchaseOrderCreate, PurchaseOrderItemIn
from app.schemas.stock import StockIssueCreate
from app.schemas.supplier import SupplierCreate
from app.services import (
    category_service,
    product_service,
    purchase_order_service,
    stock_service,
    supplier_service,
)

CATEGORIES = [
    ("Electronics", "Devices, cables and accessories"),
    ("Office Supplies", "Paper, pens and desk items"),
]

SUPPLIERS = [
    dict(name="TechSource Distributors", contact_name="Priya Nair", email="sales@techsource.example",
         phone="+91 80 4000 1000", address="12 MG Road, Bengaluru"),
    dict(name="PaperTrail Wholesale", contact_name="Arjun Mehta", email="orders@papertrail.example",
         phone="+91 22 5550 2200", address="45 Andheri East, Mumbai"),
]

# sku, name, category, supplier, unit, price, reorder level, opening qty
PRODUCTS = [
    ("EL-USB-C-1M", "USB-C Cable 1m", "Electronics", "TechSource Distributors", "pcs", "249.00", 30, 120),
    ("EL-HDMI-2M", "HDMI Cable 2m", "Electronics", "TechSource Distributors", "pcs", "399.00", 20, 12),
    ("OF-A4-500", "A4 Paper Ream (500 sheets)", "Office Supplies", "PaperTrail Wholesale", "ream", "289.00", 50, 200),
    ("OF-PEN-BL", "Ballpoint Pen Blue (box of 10)", "Office Supplies", "PaperTrail Wholesale", "box", "120.00", 25, 18),
    ("OF-NOTE-A5", "A5 Notebook", "Office Supplies", "PaperTrail Wholesale", "pcs", "95.00", 40, 0),
]


def seed(db: Session) -> None:
    if db.scalar(select(func.count(Product.id))):
        print("Database already has products; use --reset to start over.")
        return

    cats = {
        name: category_service.create_category(db, CategoryCreate(name=name, description=desc)).id
        for name, desc in CATEGORIES
    }
    sups = {s["name"]: supplier_service.create_supplier(db, SupplierCreate(**s)).id for s in SUPPLIERS}

    prods: dict[str, int] = {}
    for sku, name, cat, sup, unit, price, reorder, qty in PRODUCTS:
        p = product_service.create_product(
            db,
            ProductCreate(
                sku=sku, name=name, category_id=cats[cat], supplier_id=sups[sup], unit=unit,
                unit_price=Decimal(price), reorder_level=reorder, initial_quantity=qty,
            ),
        )
        prods[sku] = p.id

    # Some day-to-day movements.
    stock_service.issue_stock(db, StockIssueCreate(
        product_id=prods["EL-USB-C-1M"], quantity=35, reference="REQ-1001", note="IT department"))

    # Purchase orders: one received, one open.
    today = date.today()
    po1 = purchase_order_service.create_purchase_order(db, PurchaseOrderCreate(
        supplier_id=sups["PaperTrail Wholesale"], order_date=today - timedelta(days=10),
        expected_date=today - timedelta(days=5), notes="Monthly stationery order",
        items=[
            PurchaseOrderItemIn(product_id=prods["OF-PEN-BL"], quantity=30, unit_cost=Decimal("85.00")),
            PurchaseOrderItemIn(product_id=prods["OF-A4-500"], quantity=100, unit_cost=Decimal("210.00")),
        ]))
    purchase_order_service.receive_purchase_order(db, po1.id)

    purchase_order_service.create_purchase_order(db, PurchaseOrderCreate(
        supplier_id=sups["TechSource Distributors"], order_date=today - timedelta(days=2),
        expected_date=today + timedelta(days=7), notes="Restock HDMI cables",
        items=[
            PurchaseOrderItemIn(product_id=prods["EL-HDMI-2M"], quantity=30, unit_cost=Decimal("260.00")),
        ]))

    print(f"Seeded {len(cats)} categories, {len(sups)} suppliers, {len(prods)} products, 2 purchase orders.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reset", action="store_true", help="drop and recreate the inventory tables first (user accounts are kept)")
    args = parser.parse_args()

    if args.reset:
        import app.models  # noqa: F401

        # Reset inventory data only: user accounts and sign-in sessions are kept.
        keep = {"users", "user_sessions"}
        Base.metadata.drop_all(engine, tables=[t for t in Base.metadata.sorted_tables if t.name not in keep])
    init_db()
    with SessionLocal() as db:
        seed(db)


if __name__ == "__main__":
    main()
