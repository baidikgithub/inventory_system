from datetime import datetime

from pydantic import Field

from app.schemas.common import OptionalStr, Schema


class CategoryCreate(Schema):
    name: str = Field(min_length=1, max_length=100)
    description: OptionalStr = None


class CategoryUpdate(Schema):
    name: str | None = Field(None, min_length=1, max_length=100)
    description: OptionalStr = None


class CategoryRead(Schema):
    id: int
    name: str
    description: str | None
    product_count: int = 0
    created_at: datetime
