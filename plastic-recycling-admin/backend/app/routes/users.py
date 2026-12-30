"""Admin user retrieval routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.models.collection import Collection
from app.models.user import User
from app.utils.security import mask_mobile_number

router = APIRouter(
    prefix="/api/users",
    tags=["Users"],
)


def _serialize_user(user: User) -> dict:
    return {
        "user_id": user.user_id,
        "mobile_number": user.mobile_number,
        "masked_mobile": mask_mobile_number(user.mobile_number),
        "total_bottles": user.total_bottles,
        "total_weight_kg": round(float(user.total_weight_kg), 2),
        "total_rewards_inr": round(user.total_rewards_paise / 100.0, 2),
        "created_at": user.created_at,
    }


@router.get("")
def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query("", max_length=64),
    db: Session = Depends(get_db),
) -> dict:
    """List registered users with pagination and search."""
    query = db.query(User)
    cleaned = search.strip()
    if cleaned:
        pattern = f"%{cleaned}%"
        query = query.filter(
            or_(
                User.user_id.ilike(pattern),
                User.mobile_number.like(f"%{cleaned}"),
            )
        )

    total = query.count()
    users = (
        query.order_by(User.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return {
        "items": [_serialize_user(u) for u in users],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/{user_id}")
def get_user(user_id: str, db: Session = Depends(get_db)) -> dict:
    """Retrieve a single user by user_id."""
    user = db.query(User).filter(User.user_id == user_id).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )
    return _serialize_user(user)


@router.get("/{user_id}/collections")
def get_user_collections(
    user_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    """Retrieve collection records belonging to a specific user."""
    user = db.query(User).filter(User.user_id == user_id).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )

    query = (
        db.query(Collection)
        .options(joinedload(Collection.user))
        .filter(Collection.user_id == user_id)
    )
    total = query.count()
    rows = (
        query.order_by(Collection.collected_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    items = [
        {
            "collection_id": row.collection_id,
            "transaction_id": row.transaction_id,
            "user_id": row.user_id,
            "masked_mobile": mask_mobile_number(user.mobile_number),
            "machine_id": row.machine_id,
            "bottle_quantity": row.bottle_quantity,
            "plastic_weight_kg": round(float(row.plastic_weight_kg), 2),
            "reward_amount": round(row.reward_amount_paise / 100.0, 2),
            "status": row.status,
            "collected_at": row.collected_at,
        }
        for row in rows
    ]
    return {"items": items, "total": total, "page": page, "limit": limit}
