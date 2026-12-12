from app.schemas.common import MoneyOut, Schema
from app.schemas.stock import TransactionRead


class LowStockItem(Schema):
    id: int
    sku: str
    name: str
    quantity_on_hand: int
    reorder_level: int
    shortfall: int
    unit: str
    supplier_name: str | None


class DashboardSummary(Schema):
    total_products: int
    active_products: int
    total_suppliers: int
    total_stock_units: int
    total_stock_value: MoneyOut
    low_stock_count: int
    out_of_stock_count: int
    open_purchase_orders: int
    low_stock_items: list[LowStockItem]
    recent_transactions: list[TransactionRead]
