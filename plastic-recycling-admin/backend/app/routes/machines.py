"""Machine monitoring routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.models.machine import Machine

router = APIRouter(
    prefix="/api/machines",
    tags=["Machines"],
)


def _serialize_machine(row: Machine) -> dict:
    return {
        "machine_id": row.machine_id,
        "name": row.name,
        "location": row.location,
        "status": row.status,
        "maintenance_status": row.maintenance_status,
        "capacity_pct": row.capacity_pct,
        "last_reported_at": row.last_reported_at,
    }


@router.get("")
def list_machines(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query("", max_length=64),
    status_filter: str = Query("", alias="status", max_length=32),
    db: Session = Depends(get_db),
) -> dict:
    """List vending machines with pagination, search, and status filter."""
    query = db.query(Machine)
    if status_filter and status_filter.lower() != "all":
        query = query.filter(Machine.status == status_filter)

    cleaned = search.strip()
    if cleaned:
        pattern = f"%{cleaned}%"
        query = query.filter(
            or_(
                Machine.machine_id.ilike(pattern),
                Machine.name.ilike(pattern),
                Machine.location.ilike(pattern),
            )
        )

    total = query.count()
    rows = (
        query.order_by(Machine.machine_id.asc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return {
        "items": [_serialize_machine(r) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/{machine_id}")
def get_machine(machine_id: str, db: Session = Depends(get_db)) -> dict:
    """Retrieve a single machine by machine_id."""
    row = db.query(Machine).filter(Machine.machine_id == machine_id).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Machine not found."
        )
    return _serialize_machine(row)
