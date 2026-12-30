"""Payment status workflow, idempotency, and provider readiness service."""

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.models.payment import Payment
from app.models.user import User


def normalize_payment_status(value: str | None) -> str:
    """Normalize legacy mixed-case statuses to uppercase workflow states."""
    upper = (value or "PENDING").strip().upper()
    if upper in {"PENDING", "PROCESSING", "COMPLETED", "FAILED"}:
        return upper
    return "PENDING"


def is_payout_provider_configured() -> bool:
    """Return True only when real payout provider credentials are configured."""
    return bool(
        settings.razorpayx_key_id
        and settings.razorpayx_key_secret
        and settings.razorpayx_account_number
    )


def _find_payment(db: Session, payment_id: str) -> Payment:
    row = (
        db.query(Payment)
        .options(joinedload(Payment.user), joinedload(Payment.collection))
        .filter(
            or_(
                Payment.payment_id == payment_id,
                Payment.transaction_id == payment_id,
            )
        )
        .first()
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment record not found.",
        )
    return row


def get_full_payment_details(db: Session, payment_id: str) -> dict:
    """Return full payment details for an authorized admin."""
    row = _find_payment(db, payment_id)
    user = row.user
    col = row.collection
    bottle_count = col.bottle_quantity if col else 0
    total_inr = round(row.amount_paise / 100.0, 2)
    per_bottle_inr = (
        round((row.amount_paise / bottle_count) / 100.0, 2)
        if bottle_count > 0
        else 0.0
    )

    return {
        "payment_id": row.payment_id,
        "transaction_id": row.transaction_id,
        "user_id": row.user_id,
        "mobile_number": user.mobile_number if user else "",
        "verified_upi_id": user.verified_upi_id if user else None,
        "accepted_bottle_count": bottle_count,
        "reward_per_bottle_inr": per_bottle_inr,
        "total_reward_amount_inr": total_inr,
        "machine_id": col.machine_id if col else "",
        "collected_at": col.collected_at if col else None,
        "status": normalize_payment_status(row.status),
        "provider_reference_id": row.provider_reference_id,
        "provider_transaction_id": row.provider_transaction_id,
        "failure_reason": row.failure_reason,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        "processed_at": row.processed_at,
        "payout_configured": is_payout_provider_configured(),
    }


def mark_payment_as_processing(db: Session, payment_id: str) -> dict:
    """Transition a PENDING or FAILED payment to PROCESSING for admin review."""
    row = _find_payment(db, payment_id)
    current = normalize_payment_status(row.status)
    if current == "COMPLETED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Completed payments cannot be moved back to PROCESSING.",
        )

    row.status = "PROCESSING"
    row.failure_reason = None
    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    return get_full_payment_details(db, row.payment_id)


def initiate_payout(db: Session, payment_id: str, idempotency_key: str) -> dict:
    """Validate idempotency and provider config before initiating a payout."""
    row = _find_payment(db, payment_id)
    current = normalize_payment_status(row.status)

    if current == "COMPLETED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate payout prevented: payment is already COMPLETED.",
        )

    dup = (
        db.query(Payment)
        .filter(Payment.idempotency_key == idempotency_key)
        .first()
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate payout prevented: idempotency key already used.",
        )

    if not is_payout_provider_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payout integration not configured",
        )

    row.idempotency_key = idempotency_key
    row.status = "PROCESSING"
    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    return get_full_payment_details(db, row.payment_id)


def confirm_provider_payout(
    db: Session,
    payment_id: str,
    provider_status: str,
    provider_reference_id: str | None,
    provider_transaction_id: str | None,
    failure_reason: str | None,
) -> dict:
    """Apply verified payout provider confirmation (COMPLETED or FAILED)."""
    row = _find_payment(db, payment_id)
    current = normalize_payment_status(row.status)
    now_utc = datetime.now(timezone.utc)

    if current == "COMPLETED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payment is already COMPLETED.",
        )

    if provider_status == "processed":
        if not provider_reference_id or not provider_transaction_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="provider_reference_id and provider_transaction_id are required to confirm completion.",
            )
        row.status = "COMPLETED"
        row.provider_reference_id = provider_reference_id
        row.provider_transaction_id = provider_transaction_id
        row.failure_reason = None
        row.processed_at = now_utc
        row.updated_at = now_utc

        user = db.query(User).filter(User.user_id == row.user_id).first()
        if user is not None:
            user.total_rewards_paise += row.amount_paise
    else:
        row.status = "FAILED"
        row.failure_reason = failure_reason or "Payout failed at provider."
        row.updated_at = now_utc

    db.commit()
    return get_full_payment_details(db, row.payment_id)
