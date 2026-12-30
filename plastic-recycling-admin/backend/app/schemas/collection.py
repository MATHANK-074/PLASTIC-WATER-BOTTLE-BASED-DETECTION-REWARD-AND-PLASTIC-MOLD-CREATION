"""Collection Pydantic schemas."""

from datetime import datetime
from pydantic import BaseModel


class CollectionResponse(BaseModel):
    """Collection record response."""

    collection_id: str
    transaction_id: str
    user_id: str
    masked_mobile: str
    machine_id: str
    bottle_quantity: int
    plastic_weight_kg: float
    reward_amount: float
    status: str
    collected_at: datetime | None = None
