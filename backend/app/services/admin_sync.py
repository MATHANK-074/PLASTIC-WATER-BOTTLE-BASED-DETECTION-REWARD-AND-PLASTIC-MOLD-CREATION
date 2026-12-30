"""Dedicated REST API client to sync verified collections to ECO ADMIN."""

from datetime import datetime, timezone
import json
import logging
import re
import httpx
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.models import PendingAdminSync

logger = logging.getLogger(__name__)
MOBILE_REGEX = re.compile(r"^\d{10}$")


class AdminCollectionPayload(BaseModel):
    """Validated outgoing collection payload for the Admin Portal."""

    user_id: str | None = None
    mobile_number: str = Field(..., min_length=10, max_length=10)
    machine_id: str = Field(..., min_length=2, max_length=64)
    transaction_id: str = Field(..., min_length=3, max_length=64)
    bottle_count: int = Field(..., ge=1)
    weight_grams: float | None = Field(default=None, ge=0.0)
    collected_at: str
    collection_status: str = "Completed"
    reward_amount_paise: int = Field(..., ge=0)
    payment_status: str = "Pending"
    payment_reference_id: str | None = None

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        if not MOBILE_REGEX.match(value):
            raise ValueError("Mobile number must be exactly 10 digits.")
        return value


def _mask_mobile(mobile: str) -> str:
    return f"******{mobile[-4:]}" if len(mobile) >= 4 else "******"


def register_user_with_admin(mobile_number: str) -> tuple[str | None, bool]:
    """Register or retrieve a user in Eco Admin SQLite by mobile number."""
    if not settings.admin_portal_api_url or not settings.admin_portal_api_key:
        return None, False

    url = f"{settings.admin_portal_api_url}/api/ingest/users"
    headers = {"X-Machine-Api-Key": settings.admin_portal_api_key}
    try:
        with httpx.Client(timeout=settings.admin_portal_timeout_seconds) as client:
            response = client.post(
                url,
                json={"mobile_number": mobile_number},
                headers=headers,
            )
        if response.status_code in (200, 201):
            data = response.json()
            return data.get("user_id"), True
        logger.warning(
            "Eco Admin user registration returned HTTP %s for user=%s",
            response.status_code,
            _mask_mobile(mobile_number),
        )
    except httpx.RequestError as exc:
        logger.warning(
            "Eco Admin unreachable during user registration for user=%s: %s",
            _mask_mobile(mobile_number),
            type(exc).__name__,
        )
    return None, False


def enqueue_collection_sync(db: Session, payload: AdminCollectionPayload) -> PendingAdminSync:
    """Persist an outgoing collection event locally before/on Admin Portal sync."""
    existing = (
        db.query(PendingAdminSync)
        .filter(PendingAdminSync.transaction_id == payload.transaction_id)
        .first()
    )
    if existing is not None:
        return existing

    record = PendingAdminSync(
        transaction_id=payload.transaction_id,
        payload_json=payload.model_dump_json(),
        status="PENDING",
        retry_count=0,
        last_error="",
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def _post_to_admin_portal(payload_dict: dict, transaction_id: str) -> tuple[bool, str]:
    """Send a single collection payload to the Admin Portal with retry on 5xx/network."""
    if not settings.admin_portal_api_url:
        return False, "ADMIN_PORTAL_API_URL is not configured."
    if not settings.admin_portal_api_key:
        return False, "ADMIN_PORTAL_API_KEY is not configured."

    url = f"{settings.admin_portal_api_url}/api/ingest/collections"
    headers = {
        "X-Machine-Api-Key": settings.admin_portal_api_key,
        "X-Idempotency-Key": transaction_id,
    }

    last_error = "Unknown sync error."
    for _attempt in range(2):
        try:
            with httpx.Client(timeout=settings.admin_portal_timeout_seconds) as client:
                response = client.post(url, json=payload_dict, headers=headers)
            if response.status_code in (200, 201, 409):
                return True, ""
            if 400 <= response.status_code < 500:
                return False, f"Admin Portal rejected payload (HTTP {response.status_code})."
            last_error = f"Admin Portal server error (HTTP {response.status_code})."
        except httpx.RequestError as exc:
            last_error = f"Network error: {type(exc).__name__}"

    return False, last_error


def sync_pending_records(db: Session) -> dict:
    """Attempt to synchronize all PENDING local records to the Admin Portal."""
    pending_rows = (
        db.query(PendingAdminSync)
        .filter(PendingAdminSync.status == "PENDING")
        .order_by(PendingAdminSync.id.asc())
        .all()
    )

    synced = 0
    failed = 0
    for row in pending_rows:
        payload_dict = json.loads(row.payload_json)
        ok, err = _post_to_admin_portal(payload_dict, row.transaction_id)
        row.retry_count += 1
        if ok:
            row.status = "SYNCED"
            row.last_error = ""
            row.synced_at = datetime.now(timezone.utc).isoformat()
            synced += 1
        else:
            row.last_error = err[:250]
            failed += 1
            masked = _mask_mobile(payload_dict.get("mobile_number", ""))
            logger.warning(
                "Admin sync deferred for txn=%s user=%s: %s",
                row.transaction_id,
                masked,
                row.last_error,
            )

    db.commit()
    return {"synced": synced, "pending": failed}


def sync_in_background() -> None:
    """Background task entry point using a fresh DB session."""
    db = SessionLocal()
    try:
        sync_pending_records(db)
    finally:
        db.close()
