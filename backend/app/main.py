"""FastAPI entry point for the Automated Localized Plastic Recycler."""

from contextlib import asynccontextmanager
import logging
import os
import re
import tempfile

from fastapi import BackgroundTasks, Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.config import settings
from app.database import Base, engine, get_db
from app.ml.detector import BottleDetector
from app.models import ActiveVendingSession, PendingAdminSync, VendingSession
from app.services.hardware_client import (
    arm_gate_cycle,
    close_gate,
    get_hardware_status,
)
from app.services.admin_sync import (
    AdminCollectionPayload,
    enqueue_collection_sync,
    register_user_with_admin,
    sync_in_background,
    sync_pending_records,
)

logger = logging.getLogger(__name__)

MOBILE_PATTERN = re.compile(r"^[6-9]\d{9}$")

detector = BottleDetector(
    model_path=settings.yolo_model_path,
    target_class_id=settings.yolo_target_class_id,
    confidence_threshold=settings.yolo_confidence_threshold,
)


class SessionStartRequest(BaseModel):
    """Request payload when a user submits their mobile number to start."""

    session_id: str = Field(..., min_length=3, max_length=64)
    mobile_number: str = Field(..., min_length=10, max_length=10)
    created_at: str = Field(..., min_length=1, max_length=64)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, value: str) -> str:
        if not MOBILE_PATTERN.match(value):
            raise ValueError(
                "Mobile number must be 10 digits starting with 6, 7, 8, or 9."
            )
        return value


class BottleDepositRequest(BaseModel):
    """Request payload when a bottle is confirmed by IR sensor + 2nd gate."""

    session_id: str = Field(..., min_length=3, max_length=64)
    bottle_index: int = Field(..., ge=1, le=1000)
    weight_grams: float | None = Field(default=None, ge=0.0)
    collected_at: str = Field(..., min_length=1, max_length=64)


class VendingSessionCreate(BaseModel):
    """Request payload for saving a completed vending session."""

    session_id: str = Field(..., min_length=3, max_length=64)
    mobile_number: str = Field(..., min_length=10, max_length=10)
    accepted_bottle_count: int = Field(..., ge=1)
    created_at: str = Field(..., min_length=1, max_length=64)
    completed_at: str = Field(..., min_length=1, max_length=64)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, value: str) -> str:
        if not MOBILE_PATTERN.match(value):
            raise ValueError(
                "Mobile number must be 10 digits starting with 6, 7, 8, or 9."
            )
        return value


def mask_mobile_number(mobile_number: str) -> str:
    """Return a masked mobile number (e.g., ******3210)."""
    return f"******{mobile_number[-4:]}"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables and load the YOLO model once at startup."""
    Base.metadata.create_all(bind=engine)
    try:
        detector.load()
        logger.info("YOLO bottle detector initialized from %s", settings.yolo_model_path)
    except Exception as exc:
        logger.exception("Failed to initialize YOLO detector: %s", exc)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.4.0",
    description="Backend API for the Automated Localized Plastic Recycler prototype.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict:
    """Return current application health and YOLO detector status."""
    return {
        "status": "ok",
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "detector_initialized": detector.is_initialized,
        "ai_detection": "Initialized" if detector.is_initialized else "Not initialized",
        "accepted_bottles": 0,
        "reward_inr": 0,
    }


@app.post("/api/detect")
async def detect_bottle(file: UploadFile = File(...)) -> dict:
    """Run in-memory YOLO bottle detection (COCO class 39) on an uploaded image."""
    if not detector.is_initialized:
        raise HTTPException(
            status_code=503,
            detail="YOLO detector is not initialized.",
        )

    try:
        image_bytes = await file.read()
        return detector.detect_from_bytes(image_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected inference error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Inference failed while processing the uploaded image.",
        ) from exc


@app.post("/api/detect-video")
async def detect_bottle_video(file: UploadFile = File(...)) -> dict:
    """Analyze a recorded video upload and count unique tracked COCO bottles."""
    if not detector.is_initialized:
        raise HTTPException(
            status_code=503,
            detail="YOLO detector is not initialized.",
        )

    video_bytes = await file.read()
    if not video_bytes:
        raise HTTPException(status_code=400, detail="Uploaded video file is empty.")

    suffix = os.path.splitext(file.filename or "")[1] or ".webm"
    temp_path = ""
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(video_bytes)
            temp_path = tmp.name

        return detector.detect_video_from_path(temp_path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected video inference error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Inference failed while processing the uploaded video.",
        ) from exc
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                logger.warning("Failed to remove temporary video file: %s", temp_path)


@app.post("/api/sessions/start")
def start_vending_session(
    payload: SessionStartRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Register/reuse user in Eco Admin and persist active vending session."""
    existing = (
        db.query(ActiveVendingSession)
        .filter(ActiveVendingSession.session_id == payload.session_id)
        .first()
    )
    if existing is not None:
        return {
            "session_id": existing.session_id,
            "user_id": existing.user_id,
            "masked_mobile_number": mask_mobile_number(existing.mobile_number),
            "admin_synced": existing.user_id is not None,
        }

    user_id, admin_synced = register_user_with_admin(payload.mobile_number)
    active = ActiveVendingSession(
        session_id=payload.session_id,
        user_id=user_id,
        mobile_number=payload.mobile_number,
        accepted_bottle_count=0,
        status="ACTIVE",
        created_at=payload.created_at,
    )
    db.add(active)
    db.commit()
    db.refresh(active)

    return {
        "session_id": active.session_id,
        "user_id": active.user_id,
        "masked_mobile_number": mask_mobile_number(active.mobile_number),
        "admin_synced": admin_synced,
    }


@app.post("/api/sessions/deposit")
def record_bottle_deposit(
    payload: BottleDepositRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> dict:
    """Record a single IR + 2nd-gate confirmed bottle deposit and sync to Eco Admin."""
    active = (
        db.query(ActiveVendingSession)
        .filter(ActiveVendingSession.session_id == payload.session_id)
        .first()
    )
    if active is None:
        raise HTTPException(
            status_code=404,
            detail="Active vending session not found.",
        )

    transaction_id = f"{payload.session_id}-B{payload.bottle_index}"
    already_queued = (
        db.query(PendingAdminSync)
        .filter(PendingAdminSync.transaction_id == transaction_id)
        .first()
    )
    if already_queued is not None:
        return {
            "transaction_id": transaction_id,
            "accepted_bottle_count": active.accepted_bottle_count,
            "queued": True,
        }

    active.accepted_bottle_count += 1
    db.commit()

    sync_payload = AdminCollectionPayload(
        user_id=active.user_id,
        mobile_number=active.mobile_number,
        machine_id=settings.machine_id,
        transaction_id=transaction_id,
        bottle_count=1,
        weight_grams=payload.weight_grams,
        collected_at=payload.collected_at,
        collection_status="Completed",
        reward_amount_paise=settings.reward_per_bottle_inr * 100,
        payment_status="Pending",
        payment_reference_id=None,
    )
    enqueue_collection_sync(db, sync_payload)
    background_tasks.add_task(sync_in_background)

    return {
        "transaction_id": transaction_id,
        "accepted_bottle_count": active.accepted_bottle_count,
        "queued": True,
    }


@app.post("/api/sessions", status_code=201)
def create_vending_session(
    payload: VendingSessionCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> dict:
    """Save a completed vending session and queue Admin Portal sync."""
    existing = (
        db.query(VendingSession)
        .filter(VendingSession.session_id == payload.session_id)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Duplicate session submission: session ID already exists.",
        )

    reward_per_bottle = settings.reward_per_bottle_inr
    total_reward = payload.accepted_bottle_count * reward_per_bottle

    record = VendingSession(
        session_id=payload.session_id,
        mobile_number=payload.mobile_number,
        accepted_bottle_count=payload.accepted_bottle_count,
        reward_per_bottle_inr=reward_per_bottle,
        total_reward_amount=total_reward,
        created_at=payload.created_at,
        completed_at=payload.completed_at,
        reward_request_status="PENDING_ADMIN",
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    active = (
        db.query(ActiveVendingSession)
        .filter(ActiveVendingSession.session_id == record.session_id)
        .first()
    )
    user_id = active.user_id if active else None
    if active is not None:
        active.status = "COMPLETED"
        db.commit()

    # Only enqueue whole-session sync if per-bottle deposits were not already queued
    existing_deposits = (
        db.query(PendingAdminSync)
        .filter(PendingAdminSync.transaction_id.like(f"{record.session_id}-B%"))
        .count()
    )
    if existing_deposits == 0:
        sync_payload = AdminCollectionPayload(
            user_id=user_id,
            mobile_number=record.mobile_number,
            machine_id=settings.machine_id,
            transaction_id=record.session_id,
            bottle_count=record.accepted_bottle_count,
            weight_grams=None,
            collected_at=record.completed_at,
            collection_status="Completed",
            reward_amount_paise=total_reward * 100,
            payment_status="Pending",
            payment_reference_id=None,
        )
        enqueue_collection_sync(db, sync_payload)
        background_tasks.add_task(sync_in_background)

    return {
        "session_id": record.session_id,
        "masked_mobile_number": mask_mobile_number(record.mobile_number),
        "accepted_bottle_count": record.accepted_bottle_count,
        "reward_per_bottle_inr": record.reward_per_bottle_inr,
        "total_reward_amount": record.total_reward_amount,
        "created_at": record.created_at,
        "completed_at": record.completed_at,
        "reward_request_status": record.reward_request_status,
    }


@app.post("/api/sync-pending")
def trigger_pending_sync(db: Session = Depends(get_db)) -> dict:
    """Retry any pending collection records queued while Admin Portal was offline."""
    return sync_pending_records(db)


@app.get("/api/hardware/status")
def hardware_status() -> dict:
    """Return live IR sensor and servo gate status from NodeMCU v3."""
    return get_hardware_status()


@app.post("/api/hardware/cycle/arm")
def hardware_arm_cycle() -> dict:
    """Open the NodeMCU servo gate and arm the IR sensor."""
    return arm_gate_cycle()


@app.post("/api/hardware/gate/close")
def hardware_close_gate() -> dict:
    """Close the NodeMCU servo gate."""
    return close_gate()
