"""Collection records routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.models.collection import Collection
from app.models.user import User
from app.utils.security import mask_mobile_number

router = APIRouter(
    prefix="/api/collections",
    tags=["Collections"],
)


def _serialize_collection(row: Collection) -> dict:
    mobile = row.user.mobile_number if row.user else ""
    return {
        "collection_id": row.collection_id,
        "transaction_id": row.transaction_id,
        "user_id": row.user_id,
        "mobile_number": mobile,
        "masked_mobile": mask_mobile_number(mobile),
        "machine_id": row.machine_id,
        "bottle_quantity": row.bottle_quantity,
        "plastic_weight_kg": round(float(row.plastic_weight_kg), 2),
        "reward_amount": round(row.reward_amount_paise / 100.0, 2),
        "status": row.status,
        "collected_at": row.collected_at,
    }


@router.get("")
def list_collections(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query("", max_length=64),
    status_filter: str = Query("", alias="status", max_length=32),
    db: Session = Depends(get_db),
) -> dict:
    """List collection records with pagination, search, and status filter."""
    query = db.query(Collection).options(joinedload(Collection.user))
    if status_filter and status_filter.lower() != "all":
        query = query.filter(Collection.status == status_filter)

    cleaned = search.strip()
    if cleaned:
        pattern = f"%{cleaned}%"
        query = query.join(Collection.user).filter(
            or_(
                Collection.transaction_id.ilike(pattern),
                Collection.machine_id.ilike(pattern),
                User.mobile_number.like(f"%{cleaned}"),
            )
        )

    total = query.count()
    rows = (
        query.order_by(Collection.collected_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return {
        "items": [_serialize_collection(r) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/{collection_id}")
def get_collection(collection_id: str, db: Session = Depends(get_db)) -> dict:
    """Retrieve a single collection record by collection_id or transaction_id."""
    row = (
        db.query(Collection)
        .options(joinedload(Collection.user))
        .filter(
            or_(
                Collection.collection_id == collection_id,
                Collection.transaction_id == collection_id,
            )
        )
        .first()
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection record not found.",
        )
    return _serialize_collection(row)
