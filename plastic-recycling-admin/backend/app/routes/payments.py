"""Payment transaction retrieval and authorized payout management routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.models.payment import Payment
from app.models.user import User
from app.schemas.payment import (
    ManualPaymentCompleteRequest,
    ManualPaymentFailRequest,
    PaymentDetailResponse,
    PayoutInitiateRequest,
    ProviderConfirmRequest,
)
from app.services.payout_service import (
    confirm_provider_payout,
    get_full_payment_details,
    initiate_payout,
    is_payout_provider_configured,
    mark_payment_as_processing,
    normalize_payment_status,
)
from app.utils.security import mask_mobile_number

router = APIRouter(
    prefix="/api/payments",
    tags=["Payments"],
)


def _serialize_masked_payment(row: Payment) -> dict:
    mobile = row.user.mobile_number if row.user else ""
    return {
        "payment_id": row.payment_id,
        "transaction_id": row.transaction_id,
        "user_id": row.user_id,
        "mobile_number": mobile,
        "masked_mobile": mask_mobile_number(mobile),
        "amount_inr": round(row.amount_paise / 100.0, 2),
        "status": normalize_payment_status(row.status),
        "created_at": row.created_at,
        "processed_at": row.processed_at,
    }


@router.get("")
def list_payments(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query("", max_length=64),
    status_filter: str = Query("", alias="status", max_length=32),
    db: Session = Depends(get_db),
) -> dict:
    """List masked payment records with pagination, search, and status filter."""
    query = db.query(Payment).options(joinedload(Payment.user))
    if status_filter and status_filter.lower() != "all":
        query = query.filter(func.upper(Payment.status) == status_filter.upper())

    cleaned = search.strip()
    if cleaned:
        pattern = f"%{cleaned}%"
        query = query.join(Payment.user).filter(
            or_(
                Payment.payment_id.ilike(pattern),
                Payment.transaction_id.ilike(pattern),
                User.mobile_number.like(f"%{cleaned}"),
            )
        )

    total = query.count()
    rows = (
        query.order_by(Payment.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return {
        "items": [_serialize_masked_payment(r) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
        "payout_configured": is_payout_provider_configured(),
    }


@router.get("/{payment_id}")
def get_payment(payment_id: str, db: Session = Depends(get_db)) -> dict:
    """Retrieve a single masked payment record."""
    row = (
        db.query(Payment)
        .options(joinedload(Payment.user))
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
    return _serialize_masked_payment(row)


@router.get("/{payment_id}/details", response_model=PaymentDetailResponse)
def get_payment_details_authorized(
    payment_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Return full mobile number and payout details for a payment record."""
    return get_full_payment_details(db, payment_id)


@router.post("/{payment_id}/process", response_model=PaymentDetailResponse)
def process_payment(
    payment_id: str,
    db: Session = Depends(get_db),
) -> dict:
    """Mark a payment as PROCESSING."""
    return mark_payment_as_processing(db, payment_id)


@router.post("/{payment_id}/payout", response_model=PaymentDetailResponse)
def trigger_payout(
    payment_id: str,
    payload: PayoutInitiateRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Initiate a provider payout if configured; never fakes completion."""
    return initiate_payout(db, payment_id, payload.idempotency_key)


@router.post("/{payment_id}/provider-confirm", response_model=PaymentDetailResponse)
def provider_confirm_payout(
    payment_id: str,
    payload: ProviderConfirmRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Record verified provider confirmation (COMPLETED or FAILED)."""
    return confirm_provider_payout(
        db,
        payment_id,
        payload.provider_status,
        payload.provider_reference_id,
        payload.provider_transaction_id,
        payload.failure_reason,
    )


@router.post("/{payment_id}/manual-complete", response_model=PaymentDetailResponse)
def manual_complete_payout(
    payment_id: str,
    payload: ManualPaymentCompleteRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Record manual UPI transfer sent by the admin using the user's mobile."""
    utr = payload.utr_reference.strip() or f"MANUAL-{payment_id}"
    return confirm_provider_payout(
        db,
        payment_id,
        "processed",
        "MANUAL-UPI",
        utr,
        None,
    )


@router.post("/{payment_id}/manual-fail", response_model=PaymentDetailResponse)
def manual_fail_payout(
    payment_id: str,
    payload: ManualPaymentFailRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Record manual payout failure reason."""
    return confirm_provider_payout(
        db,
        payment_id,
        "failed",
        None,
        None,
        payload.failure_reason.strip() or "Manual payout failed.",
    )
