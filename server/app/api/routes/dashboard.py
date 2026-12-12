from fastapi import APIRouter, Query

from app.api.deps import DbSession
from app.schemas.dashboard import DashboardSummary
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def summary(
    db: DbSession,
    low_stock_limit: int = Query(10, ge=1, le=100),
    recent_limit: int = Query(10, ge=1, le=100),
):
    return dashboard_service.get_summary(db, low_stock_limit, recent_limit)
