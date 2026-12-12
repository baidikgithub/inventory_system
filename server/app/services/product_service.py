from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import unit_of_work
from app.core.exceptions import ConflictError, NotFoundError
from app.models import Category, Product, PurchaseOrderItem, StockTransaction, Supplier, TransactionType
from app.schemas.common import Page, PageParams
from app.schemas.product import ProductCreate, ProductRead, ProductSort, ProductUpdate, StockStatus
from app.services.search import contains_ci
from app.services.stock_service import apply_movement

_SORTS = {
    "name": Product.name.asc(),
    "-name": Product.name.desc(),
    "sku": Product.sku.asc(),
    "-sku": Product.sku.desc(),
    "quantity": Product.quantity_on_hand.asc(),
    "-quantity": Product.quantity_on_hand.desc(),
    "price": Product.unit_price.asc(),
    "-price": Product.unit_price.desc(),
    "-updated": Product.updated_at.desc(),
}

_NON_NULLABLE = {"sku", "name", "unit", "unit_price", "reorder_level", "is_active"}


def _with_relations(stmt):
    return stmt.options(joinedload(Product.category), joinedload(Product.supplier))


def _get(db: Session, product_id: int) -> Product:
    product = db.scalars(_with_relations(select(Product)).where(Product.id == product_id)).first()
    if product is None:
        raise NotFoundError(f"Product {product_id} not found")
    return product


def _check_refs(db: Session, category_id: int | None, supplier_id: int | None) -> None:
    if category_id is not None and db.get(Category, category_id) is None:
        raise NotFoundError(f"Category {category_id} not found")
    if supplier_id is not None and db.get(Supplier, supplier_id) is None:
        raise NotFoundError(f"Supplier {supplier_id} not found")


def _check_sku_free(db: Session, sku: str, exclude_id: int | None = None) -> None:
    stmt = select(Product.id).where(func.upper(Product.sku) == sku.upper())
    if exclude_id is not None:
        stmt = stmt.where(Product.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"SKU '{sku}' is already in use", details={"field": "sku"})


def list_products(
    db: Session,
    params: PageParams,
    *,
    q: str | None = None,
    category_id: int | None = None,
    supplier_id: int | None = None,
    stock_status: StockStatus = "all",
    is_active: bool | None = None,
    sort: ProductSort = "name",
) -> Page[ProductRead]:
    stmt = select(Product)
    if q:
        stmt = stmt.where(or_(contains_ci(Product.sku, q), contains_ci(Product.name, q)))
    if category_id is not None:
        stmt = stmt.where(Product.category_id == category_id)
    if supplier_id is not None:
        stmt = stmt.where(Product.supplier_id == supplier_id)
    if is_active is not None:
        stmt = stmt.where(Product.is_active == is_active)
    if stock_status == "low":
        stmt = stmt.where(Product.quantity_on_hand <= Product.reorder_level)
    elif stock_status == "out":
        stmt = stmt.where(Product.quantity_on_hand == 0)
    elif stock_status == "in":
        stmt = stmt.where(Product.quantity_on_hand > Product.reorder_level)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        _with_relations(stmt)
        .order_by(_SORTS[sort], Product.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return Page(
        items=[ProductRead.from_model(p) for p in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


def get_product(db: Session, product_id: int) -> ProductRead:
    return ProductRead.from_model(_get(db, product_id))


def create_product(db: Session, data: ProductCreate) -> ProductRead:
    with unit_of_work(db):
        sku = data.sku.upper()
        _check_sku_free(db, sku)
        _check_refs(db, data.category_id, data.supplier_id)
        product = Product(
            **data.model_dump(exclude={"initial_quantity", "sku"}),
            sku=sku,
            quantity_on_hand=0,
        )
        db.add(product)
        db.flush()
        if data.initial_quantity > 0:
            apply_movement(
                db,
                product_id=product.id,
                delta=data.initial_quantity,
                txn_type=TransactionType.ADJUSTMENT,
                note="Opening stock",
            )
    return get_product(db, product.id)


def update_product(db: Session, product_id: int, data: ProductUpdate) -> ProductRead:
    with unit_of_work(db):
        product = _get(db, product_id)
        changes = {
            k: v for k, v in data.model_dump(exclude_unset=True).items()
            if not (k in _NON_NULLABLE and v is None)
        }
        if "sku" in changes:
            changes["sku"] = changes["sku"].upper()
            _check_sku_free(db, changes["sku"], exclude_id=product_id)
        _check_refs(db, changes.get("category_id"), changes.get("supplier_id"))
        for key, value in changes.items():
            setattr(product, key, value)
    db.expire_all()
    return get_product(db, product_id)


def delete_product(db: Session, product_id: int) -> None:
    with unit_of_work(db):
        product = _get(db, product_id)
        has_history = db.scalar(select(exists().where(StockTransaction.product_id == product_id)))
        on_po = db.scalar(select(exists().where(PurchaseOrderItem.product_id == product_id)))
        if has_history or on_po:
            raise ConflictError(
                f"Product {product.sku} has stock history or purchase orders and cannot be deleted. "
                "Deactivate it instead."
            )
        db.delete(product)
