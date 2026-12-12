from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import Field

from app.models import Product
from app.schemas.common import MoneyIn, MoneyOut, OptionalStr, Schema

SKU_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9\-_.]{0,49}$"


class ProductCreate(Schema):
    sku: str = Field(min_length=1, max_length=50, pattern=SKU_PATTERN)
    name: str = Field(min_length=1, max_length=200)
    description: OptionalStr = None
    unit: str = Field("pcs", min_length=1, max_length=20)
    unit_price: MoneyIn = Decimal("0")
    reorder_level: int = Field(0, ge=0, le=1_000_000)
    category_id: int | None = None
    supplier_id: int | None = None
    is_active: bool = True
    # Opening stock is recorded as an ADJUSTMENT transaction so history stays complete.
    initial_quantity: int = Field(0, ge=0, le=10_000_000)


class ProductUpdate(Schema):
    """quantity_on_hand is deliberately absent: stock only changes through stock movements."""

    sku: str | None = Field(None, min_length=1, max_length=50, pattern=SKU_PATTERN)
    name: str | None = Field(None, min_length=1, max_length=200)
    description: OptionalStr = None
    unit: str | None = Field(None, min_length=1, max_length=20)
    unit_price: MoneyIn | None = None
    reorder_level: int | None = Field(None, ge=0, le=1_000_000)
    category_id: int | None = None
    supplier_id: int | None = None
    is_active: bool | None = None


class ProductRead(Schema):
    id: int
    sku: str
    name: str
    description: str | None
    unit: str
    unit_price: MoneyOut
    reorder_level: int
    quantity_on_hand: int
    is_active: bool
    is_low_stock: bool
    category_id: int | None
    category_name: str | None
    supplier_id: int | None
    supplier_name: str | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_model(cls, p: Product) -> "ProductRead":
        return cls(
            id=p.id,
            sku=p.sku,
            name=p.name,
            description=p.description,
            unit=p.unit,
            unit_price=p.unit_price,
            reorder_level=p.reorder_level,
            quantity_on_hand=p.quantity_on_hand,
            is_active=p.is_active,
            is_low_stock=p.is_low_stock,
            category_id=p.category_id,
            category_name=p.category.name if p.category else None,
            supplier_id=p.supplier_id,
            supplier_name=p.supplier.name if p.supplier else None,
            created_at=p.created_at,
            updated_at=p.updated_at,
        )


ProductSort = Literal["name", "-name", "sku", "-sku", "quantity", "-quantity", "price", "-price", "-updated"]
StockStatus = Literal["all", "low", "out", "in"]
