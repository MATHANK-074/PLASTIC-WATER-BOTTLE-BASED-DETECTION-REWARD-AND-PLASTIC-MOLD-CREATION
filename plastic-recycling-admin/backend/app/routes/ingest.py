"""Machine-to-Admin ingestion routes secured with shared API key."""

from datetime import datetime, timezone
import hmac
import uuid
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.dependencies import get_db
from app.models.collection import Collection
from app.models.machine import Machine
from app.models.notification import Notification
from app.models.payment import Payment
from app.models.user import User
from app.schemas.ingest import (
    CollectionIngestRequest,
    PaymentStatusUpdateRequest,
    UserRegisterRequest,
)
from app.utils.security import mask_mobile_number


def verify_machine_api_key(
    x_machine_api_key: str | None = Header(default=None, alias="X-Machine-Api-Key"),
) -> None:
    """Verify shared machine-to-admin API secret from environment variables."""
    expected = settings.machine_api_key
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MACHINE_API_KEY is not configured on the Admin Portal.",
        )
    if not x_machine_api_key or not hmac.compare_digest(x_machine_api_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing machine API key.",
        )


router = APIRouter(
    prefix="/api/ingest",
    tags=["Machine Ingest"],
    dependencies=[Depends(verify_machine_api_key)],
)


@router.post("/users")
def register_or_get_user(
    payload: UserRegisterRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Create a user in SQLite if new, or reuse the existing user by mobile."""
    existing = (
        db.query(User)
        .filter(User.mobile_number == payload.mobile_number)
        .first()
    )
    if existing is not None:
        return {
            "user_id": existing.user_id,
            "masked_mobile": mask_mobile_number(existing.mobile_number),
            "created": False,
        }

    user = User(
        user_id=f"USR-{uuid.uuid4().hex[:8].upper()}",
        mobile_number=payload.mobile_number,
        total_bottles=0,
        total_weight_kg=0.0,
        total_rewards_paise=0,
        created_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "user_id": user.user_id,
        "masked_mobile": mask_mobile_number(user.mobile_number),
        "created": True,
    }


@router.post("/collections", status_code=201)
def ingest_collection(
    payload: CollectionIngestRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Persist a verified vending collection and pending payment in SQLite."""
    existing = (
        db.query(Collection)
        .filter(Collection.transaction_id == payload.transaction_id)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate transaction_id: collection already recorded.",
        )

    now_utc = datetime.now(timezone.utc)
    weight_kg = (
        round(payload.weight_grams / 1000.0, 4)
        if payload.weight_grams is not None
        else 0.0
    )

    # Reuse user by user_id or mobile_number, or create if new
    user = None
    if payload.user_id:
        user = db.query(User).filter(User.user_id == payload.user_id).first()
    if user is None:
        user = (
            db.query(User)
            .filter(User.mobile_number == payload.mobile_number)
            .first()
        )
    if user is None:
        user = User(
            user_id=f"USR-{uuid.uuid4().hex[:8].upper()}",
            mobile_number=payload.mobile_number,
            total_bottles=0,
            total_weight_kg=0.0,
            total_rewards_paise=0,
            created_at=now_utc,
        )
        db.add(user)
        db.flush()

    if payload.collection_status == "Completed":
        user.total_bottles += payload.bottle_count
        user.total_weight_kg = round(user.total_weight_kg + weight_kg, 4)

    # Upsert machine by unique machine_id
    machine = (
        db.query(Machine)
        .filter(Machine.machine_id == payload.machine_id)
        .first()
    )
    if machine is None:
        machine = Machine(
            machine_id=payload.machine_id,
            name=f"Kiosk {payload.machine_id}",
            location="Local Prototype",
            status="Online",
            maintenance_status="Normal",
            capacity_pct=0,
            last_reported_at=now_utc,
            created_at=now_utc,
        )
        db.add(machine)
        db.flush()
    else:
        machine.status = "Online"
        machine.last_reported_at = now_utc

    collection_id = f"COL-{uuid.uuid4().hex[:8].upper()}"
    collection = Collection(
        collection_id=collection_id,
        transaction_id=payload.transaction_id,
        user_id=user.user_id,
        machine_id=machine.machine_id,
        bottle_quantity=payload.bottle_count,
        plastic_weight_kg=weight_kg,
        reward_amount_paise=payload.reward_amount_paise,
        status=payload.collection_status,
        collected_at=payload.collected_at,
    )
    db.add(collection)
    db.flush()

    # Never treat client-provided Completed payment_status as proof of payment
    # without a verified payment reference ID.
    verified_payment_status = (
        "Completed"
        if payload.payment_status == "Completed" and payload.payment_reference_id
        else ("Failed" if payload.payment_status == "Failed" else "Pending")
    )
    processed_at = now_utc if verified_payment_status == "Completed" else None
    if verified_payment_status == "Completed":
        user.total_rewards_paise += payload.reward_amount_paise

    payment_id = payload.payment_reference_id or f"PAY-{uuid.uuid4().hex[:8].upper()}"
    payment = Payment(
        payment_id=payment_id,
        transaction_id=payload.transaction_id,
        collection_id=collection.collection_id,
        user_id=user.user_id,
        amount_paise=payload.reward_amount_paise,
        status=verified_payment_status,
        created_at=now_utc,
        processed_at=processed_at,
    )
    db.add(payment)

    notification = Notification(
        notification_id=f"NOTIF-{uuid.uuid4().hex[:8].upper()}",
        title=f"New collection on {machine.machine_id}",
        message=f"{payload.bottle_count} bottle(s) recorded ({collection.transaction_id}).",
        is_read=False,
        created_at=now_utc,
    )
    db.add(notification)

    db.commit()

    return {
        "collection_id": collection.collection_id,
        "transaction_id": collection.transaction_id,
        "user_id": user.user_id,
        "masked_mobile": mask_mobile_number(user.mobile_number),
        "machine_id": machine.machine_id,
        "bottle_quantity": collection.bottle_quantity,
        "plastic_weight_kg": collection.plastic_weight_kg,
        "reward_amount_paise": collection.reward_amount_paise,
        "collection_status": collection.status,
        "payment_id": payment.payment_id,
        "payment_status": payment.status,
    }


@router.patch("/payments/{transaction_id}")
def update_payment_status(
    transaction_id: str,
    payload: PaymentStatusUpdateRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Update payment status for an existing collection transaction."""
    payment = (
        db.query(Payment)
        .filter(Payment.transaction_id == transaction_id)
        .first()
    )
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment record not found.",
        )

    if payload.status == "Completed" and not payload.payment_reference_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="payment_reference_id is required to mark a payment Completed.",
        )

    was_completed = payment.status == "Completed"
    payment.status = payload.status
    if payload.payment_reference_id:
        payment.payment_id = payload.payment_reference_id

    if payload.status == "Completed":
        payment.processed_at = datetime.now(timezone.utc)
        if not was_completed:
            user = db.query(User).filter(User.user_id == payment.user_id).first()
            if user is not None:
                user.total_rewards_paise += payment.amount_paise

    db.commit()
    db.refresh(payment)
    return {
        "payment_id": payment.payment_id,
        "transaction_id": payment.transaction_id,
        "amount_paise": payment.amount_paise,
        "status": payment.status,
        "processed_at": payment.processed_at,
    }
