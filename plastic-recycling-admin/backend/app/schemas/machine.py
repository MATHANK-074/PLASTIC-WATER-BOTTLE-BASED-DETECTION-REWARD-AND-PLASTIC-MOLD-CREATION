"""Machine Pydantic schemas."""

from datetime import datetime
from pydantic import BaseModel


class MachineResponse(BaseModel):
    """Machine status response."""

    machine_id: str
    name: str
    location: str
    status: str
    maintenance_status: str
    capacity_pct: int
    last_reported_at: datetime | None = None
