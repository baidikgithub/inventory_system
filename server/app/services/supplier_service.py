from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.core.database import unit_of_work
from app.core.exceptions import ConflictError, NotFoundError
from app.models import Product, PurchaseOrder, StockTransaction, Supplier
from app.schemas.common import Page, PageParams
from app.schemas.supplier import SupplierCreate, SupplierRead, SupplierUpdate
from app.services.search import contains_ci


def _product_count():
    return (
        select(func.count(Product.id))
        .where(Product.supplier_id == Supplier.id)
        .correlate(Supplier)
        .scalar_subquery()
    )


def _to_read(supplier: Supplier, count: int) -> SupplierRead:
    data = SupplierRead.model_validate(supplier, from_attributes=True).model_dump()
    data["product_count"] = count
    return SupplierRead(**data)


def _check_name_free(db: Session, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Supplier.id).where(func.lower(Supplier.name) == name.lower())
    if exclude_id is not None:
        stmt = stmt.where(Supplier.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"Supplier '{name}' already exists", details={"field": "name"})


def list_suppliers(
    db: Session, params: PageParams, *, q: str | None = None, is_active: bool | None = None
) -> Page[SupplierRead]:
    stmt = select(Supplier)
    if q:
        stmt = stmt.where(
            or_(
                contains_ci(Supplier.name, q),
                contains_ci(Supplier.contact_name, q),
                contains_ci(Supplier.email, q),
            )
        )
    if is_active is not None:
        stmt = stmt.where(Supplier.is_active == is_active)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.add_columns(_product_count())
        .order_by(Supplier.name)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return Page(
        items=[_to_read(s, n) for s, n in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def get_supplier(db: Session, supplier_id: int) -> SupplierRead:
    row = db.execute(select(Supplier, _product_count()).where(Supplier.id == supplier_id)).first()
    if row is None:
        raise NotFoundError(f"Supplier {supplier_id} not found")
    return _to_read(*row)


def create_supplier(db: Session, data: SupplierCreate) -> SupplierRead:
    with unit_of_work(db):
        _check_name_free(db, data.name)
        supplier = Supplier(**data.model_dump())
        db.add(supplier)
        db.flush()
    return get_supplier(db, supplier.id)


def update_supplier(db: Session, supplier_id: int, data: SupplierUpdate) -> SupplierRead:
    with unit_of_work(db):
        supplier = db.get(Supplier, supplier_id)
        if supplier is None:
            raise NotFoundError(f"Supplier {supplier_id} not found")
        changes = data.model_dump(exclude_unset=True)
        for key in ("name", "is_active"):
            if key in changes and changes[key] is None:
                changes.pop(key)
        if "name" in changes:
            _check_name_free(db, changes["name"], exclude_id=supplier_id)
        for key, value in changes.items():
            setattr(supplier, key, value)
    return get_supplier(db, supplier_id)


def delete_supplier(db: Session, supplier_id: int) -> None:
    with unit_of_work(db):
        supplier = db.get(Supplier, supplier_id)
        if supplier is None:
            raise NotFoundError(f"Supplier {supplier_id} not found")
        referenced = db.scalar(
            select(
                exists().where(Product.supplier_id == supplier_id)
                | exists().where(PurchaseOrder.supplier_id == supplier_id)
                | exists().where(StockTransaction.supplier_id == supplier_id)
            )
        )
        if referenced:
            raise ConflictError(
                f"Supplier '{supplier.name}' is referenced by products, purchase orders or stock "
                "history and cannot be deleted. Deactivate it instead."
            )
        db.delete(supplier)
