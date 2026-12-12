from fastapi import APIRouter, Depends

from app.api.deps import require_manager, require_user
from app.api.routes import auth, categories, dashboard, products, purchase_orders, stock, suppliers, users

api_router = APIRouter(prefix="/api")

# ---- Public ----------------------------------------------------------------------------------
# Sign-up / sign-in / sign-out / me, and the health check.
api_router.include_router(auth.router)

# ---- Staff and managers ------------------------------------------------------------------------
# Reads, receiving and issuing stock. Writes to products, suppliers and categories, and stock
# adjustments, are restricted to managers on the individual endpoints (MANAGER_ONLY).
signed_in = APIRouter(dependencies=[Depends(require_user)])
signed_in.include_router(dashboard.router)
signed_in.include_router(products.router)
signed_in.include_router(stock.router)
signed_in.include_router(suppliers.router)
signed_in.include_router(categories.router)
api_router.include_router(signed_in)

# ---- Managers only -----------------------------------------------------------------------------
managers = APIRouter(dependencies=[Depends(require_manager)])
managers.include_router(purchase_orders.router)
managers.include_router(users.router)
api_router.include_router(managers)


@api_router.get("/health", tags=["health"])
def health():
    return {"status": "ok"}
