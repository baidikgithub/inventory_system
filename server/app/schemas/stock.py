from datetime import datetime

from pydantic import Field, field_validator

from app.models import StockTransaction, TransactionType
from app.schemas.common import MoneyIn, MoneyOut, OptionalStr, Schema


class StockReceiptCreate(Schema):
    product_id: int
    quantity: int = Field(gt=0, le=10_000_000)
    unit_cost: MoneyIn | None = None
    supplier_id: int | None = None
    reference: OptionalStr = Field(None, max_length=100)
    note: OptionalStr = None


class StockIssueCreate(Schema):
    product_id: int
    quantity: int = Field(gt=0, le=10_000_000)
    reference: OptionalStr = Field(None, max_length=100)
    note: OptionalStr = None


class StockAdjustmentCreate(Schema):
    product_id: int
    quantity: int = Field(ge=-10_000_000, le=10_000_000, description="Signed change; must not be 0")
    note: str = Field(min_length=3, description="Reason for the adjustment (required for audit)")
    reference: OptionalStr = Field(None, max_length=100)

    @field_validator("quantity")
    @classmethod
    def _non_zero(cls, v: int) -> int:
        if v == 0:
            raise ValueError("Adjustment quantity must not be zero")
        return v


class TransactionRead(Schema):
    id: int
    type: TransactionType
    product_id: int
    product_sku: str
    product_name: str
    quantity: int
    balance_after: int
    unit_cost: MoneyOut | None
    supplier_id: int | None
    supplier_name: str | None
    purchase_order_id: int | None
    po_number: str | None
    reference: str | None
    note: str | None
    created_at: datetime

    @classmethod
    def from_model(cls, t: StockTransaction) -> "TransactionRead":
        return cls(
            id=t.id,
            type=t.type,
            product_id=t.product_id,
            product_sku=t.product.sku,
            product_name=t.product.name,
            quantity=t.quantity,
            balance_after=t.balance_after,
            unit_cost=t.unit_cost,
            supplier_id=t.supplier_id,
            supplier_name=t.supplier.name if t.supplier else None,
            purchase_order_id=t.purchase_order_id,
            po_number=t.purchase_order.po_number if t.purchase_order else None,
            reference=t.reference,
            note=t.note,
            created_at=t.created_at,
        )
