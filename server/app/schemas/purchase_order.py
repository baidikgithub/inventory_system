from datetime import date, datetime

from pydantic import Field, field_validator, model_validator

from app.models import PurchaseOrder, PurchaseOrderStatus
from app.schemas.common import MoneyIn, MoneyOut, OptionalStr, Schema


class PurchaseOrderItemIn(Schema):
    product_id: int
    quantity: int = Field(gt=0, le=10_000_000)
    unit_cost: MoneyIn


def _unique_products(items: list[PurchaseOrderItemIn]) -> list[PurchaseOrderItemIn]:
    ids = [i.product_id for i in items]
    if len(ids) != len(set(ids)):
        raise ValueError("Each product may appear only once per purchase order")
    return items


class PurchaseOrderCreate(Schema):
    supplier_id: int
    order_date: date = Field(default_factory=date.today)
    expected_date: date | None = None
    notes: OptionalStr = None
    items: list[PurchaseOrderItemIn] = Field(min_length=1, max_length=200)

    @field_validator("items")
    @classmethod
    def _check_items(cls, v):
        return _unique_products(v)

    @model_validator(mode="after")
    def _dates(self):
        if self.expected_date and self.expected_date < self.order_date:
            raise ValueError("expected_date cannot be before order_date")
        return self


class PurchaseOrderUpdate(Schema):
    expected_date: date | None = None
    notes: OptionalStr = None
    items: list[PurchaseOrderItemIn] | None = Field(None, min_length=1, max_length=200)

    @field_validator("items")
    @classmethod
    def _check_items(cls, v):
        return _unique_products(v) if v is not None else v


class PurchaseOrderReceive(Schema):
    reference: OptionalStr = Field(None, max_length=100)
    note: OptionalStr = None


class PurchaseOrderItemRead(Schema):
    id: int
    product_id: int
    product_sku: str
    product_name: str
    quantity: int
    unit_cost: MoneyOut
    line_total: MoneyOut


class PurchaseOrderRead(Schema):
    id: int
    po_number: str
    supplier_id: int
    supplier_name: str
    status: PurchaseOrderStatus
    order_date: date
    expected_date: date | None
    received_at: datetime | None
    notes: str | None
    total_amount: MoneyOut
    items: list[PurchaseOrderItemRead]
    created_at: datetime

    @classmethod
    def from_model(cls, po: PurchaseOrder) -> "PurchaseOrderRead":
        return cls(
            id=po.id,
            po_number=po.po_number,
            supplier_id=po.supplier_id,
            supplier_name=po.supplier.name,
            status=po.status,
            order_date=po.order_date,
            expected_date=po.expected_date,
            received_at=po.received_at,
            notes=po.notes,
            total_amount=po.total_amount,
            created_at=po.created_at,
            items=[
                PurchaseOrderItemRead(
                    id=i.id,
                    product_id=i.product_id,
                    product_sku=i.product.sku,
                    product_name=i.product.name,
                    quantity=i.quantity,
                    unit_cost=i.unit_cost,
                    line_total=i.line_total,
                )
                for i in po.items
            ],
        )
