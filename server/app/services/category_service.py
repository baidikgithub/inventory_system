from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import unit_of_work
from app.core.exceptions import ConflictError, NotFoundError
from app.models import Category, Product
from app.schemas.category import CategoryCreate, CategoryRead, CategoryUpdate
from app.services.search import contains_ci


def _count_stmt():
    return (
        select(Category, func.count(Product.id))
        .outerjoin(Product, Product.category_id == Category.id)
        .group_by(Category.id)
    )


def _to_read(category: Category, count: int) -> CategoryRead:
    return CategoryRead(
        id=category.id,
        name=category.name,
        description=category.description,
        product_count=count,
        created_at=category.created_at,
    )


def _check_name_free(db: Session, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Category.id).where(func.lower(Category.name) == name.lower())
    if exclude_id is not None:
        stmt = stmt.where(Category.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"Category '{name}' already exists", details={"field": "name"})


def list_categories(db: Session, q: str | None = None) -> list[CategoryRead]:
    stmt = _count_stmt().order_by(Category.name)
    if q:
        stmt = stmt.where(contains_ci(Category.name, q))
    return [_to_read(c, n) for c, n in db.execute(stmt).all()]


def get_category(db: Session, category_id: int) -> CategoryRead:
    row = db.execute(_count_stmt().where(Category.id == category_id)).first()
    if row is None:
        raise NotFoundError(f"Category {category_id} not found")
    return _to_read(*row)


def create_category(db: Session, data: CategoryCreate) -> CategoryRead:
    with unit_of_work(db):
        _check_name_free(db, data.name)
        category = Category(**data.model_dump())
        db.add(category)
        db.flush()
    return get_category(db, category.id)


def update_category(db: Session, category_id: int, data: CategoryUpdate) -> CategoryRead:
    with unit_of_work(db):
        category = db.get(Category, category_id)
        if category is None:
            raise NotFoundError(f"Category {category_id} not found")
        changes = data.model_dump(exclude_unset=True)
        if changes.get("name") is None:
            changes.pop("name", None)
        else:
            _check_name_free(db, changes["name"], exclude_id=category_id)
        for key, value in changes.items():
            setattr(category, key, value)
    return get_category(db, category_id)


def delete_category(db: Session, category_id: int) -> None:
    with unit_of_work(db):
        category = db.get(Category, category_id)
        if category is None:
            raise NotFoundError(f"Category {category_id} not found")
        in_use = db.scalar(select(func.count(Product.id)).where(Product.category_id == category_id))
        if in_use:
            raise ConflictError(
                f"Category '{category.name}' is used by {in_use} product(s) and cannot be deleted"
            )
        db.delete(category)
