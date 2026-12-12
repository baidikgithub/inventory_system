from datetime import datetime

from pydantic import Field

from app.schemas.common import OptionalEmail, OptionalStr, Schema


class SupplierBase(Schema):
    name: str = Field(min_length=1, max_length=150)
    contact_name: OptionalStr = Field(None, max_length=150)
    email: OptionalEmail = None
    phone: OptionalStr = Field(None, max_length=50, pattern=r"^[0-9+()\-\s.]{5,50}$")
    address: OptionalStr = None
    is_active: bool = True


class SupplierCreate(SupplierBase):
    pass


class SupplierUpdate(Schema):
    name: str | None = Field(None, min_length=1, max_length=150)
    contact_name: OptionalStr = Field(None, max_length=150)
    email: OptionalEmail = None
    phone: OptionalStr = Field(None, max_length=50, pattern=r"^[0-9+()\-\s.]{5,50}$")
    address: OptionalStr = None
    is_active: bool | None = None


class SupplierRead(SupplierBase):
    id: int
    product_count: int = 0
    created_at: datetime
    updated_at: datetime
