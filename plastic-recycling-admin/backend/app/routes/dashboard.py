"""Dashboard analytics endpoints backed by SQLite aggregations."""

from typing import Literal
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.schemas.dashboard import DashboardOverviewResponse
from app.services.dashboard_service import (
    get_collection_trends,
    get_dashboard_overview,
    get_machine_analytics,
    get_reward_analytics,
)

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"],
)


@router.get("/overview", response_model=DashboardOverviewResponse)
def dashboard_overview(db: Session = Depends(get_db)) -> dict:
    """Return aggregated KPI metrics from SQLite."""
    return get_dashboard_overview(db)


@router.get("/collection-trends")
def collection_trends(
    period: Literal["daily", "weekly", "monthly"] = Query("daily"),
    db: Session = Depends(get_db),
) -> dict:
    """Return aggregated bottle collection trends."""
    return {"period": period, "items": get_collection_trends(db, period)}


@router.get("/machine-analytics")
def machine_analytics(db: Session = Depends(get_db)) -> dict:
    """Return aggregated plastic collection metrics by machine."""
    return {"items": get_machine_analytics(db)}


@router.get("/reward-analytics")
def reward_analytics(db: Session = Depends(get_db)) -> dict:
    """Return monthly reward distribution and collection activity breakdown."""
    return get_reward_analytics(db)
