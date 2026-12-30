"""Admin notifications routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.models.notification import Notification

router = APIRouter(
    prefix="/api/notifications",
    tags=["Notifications"],
)


def _serialize_notification(row: Notification) -> dict:
    return {
        "notification_id": row.notification_id,
        "title": row.title,
        "message": row.message,
        "is_read": row.is_read,
        "created_at": row.created_at,
    }


@router.get("")
def list_notifications(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    """List admin notifications ordered newest first."""
    rows = (
        db.query(Notification)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    unread_count = (
        db.query(Notification).filter(Notification.is_read.is_(False)).count()
    )
    return {
        "items": [_serialize_notification(r) for r in rows],
        "unread_count": unread_count,
    }


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Mark a notification as read."""
    row = (
        db.query(Notification)
        .filter(Notification.notification_id == notification_id)
        .first()
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    row.is_read = True
    db.commit()
    db.refresh(row)
    return _serialize_notification(row)
