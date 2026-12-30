"""User Pydantic schemas."""

from datetime import datetime
from pydantic import BaseModel


class UserSummary(BaseModel):
    """User record with masked mobile number."""

    user_id: str
    masked_mobile: str
    total_bottles: int
    total_weight_kg: float
    total_rewards_inr: float
    created_at: datetime | None = None
