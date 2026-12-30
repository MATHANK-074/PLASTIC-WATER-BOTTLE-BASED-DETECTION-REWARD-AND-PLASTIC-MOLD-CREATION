"""Dashboard Pydantic schemas."""

from pydantic import BaseModel


class DashboardOverviewResponse(BaseModel):
    """Aggregated KPI overview response."""

    total_registered_users: int
    total_bottles_collected: int
    total_plastic_weight_kg: float
    total_rewards_distributed_inr: float
    active_machines: int
    total_machines: int
    pending_payments_count: int
    pending_payments_inr: float
