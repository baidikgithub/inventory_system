from fastapi import APIRouter, Depends

from app.api.deps import require_user
from app.api.routes import auth, categories, dashboard, products, purchase_orders, stock, suppliers

api_router = APIRouter(prefix="/api")

# Public: sign-up / sign-in / sign-out / me, and the health check.
api_router.include_router(auth.router)

# Everything else requires a signed-in user.
protected = APIRouter(dependencies=[Depends(require_user)])
protected.include_router(dashboard.router)
protected.include_router(categories.router)
protected.include_router(suppliers.router)
protected.include_router(products.router)
protected.include_router(stock.router)
protected.include_router(purchase_orders.router)
api_router.include_router(protected)


@api_router.get("/health", tags=["health"])
def health():
    return {"status": "ok"}
