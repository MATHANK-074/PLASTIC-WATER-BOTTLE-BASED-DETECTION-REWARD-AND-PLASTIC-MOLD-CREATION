"""Authentication and single Super Admin bootstrap service (SQLAlchemy)."""

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.models.admin import Admin
from app.utils.security import (
    create_access_token,
    hash_password,
    validate_password_strength,
    verify_password,
)


def authenticate_super_admin(db: Session, email: str, password: str) -> dict:
    """Validate Super Admin credentials and issue a JWT access token."""
    normalized_email = email.strip().lower()
    admin = (
        db.query(Admin)
        .filter(Admin.email == normalized_email, Admin.role == "SUPER_ADMIN")
        .first()
    )

    if admin is None or not verify_password(password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(
        subject=admin.email,
        role="SUPER_ADMIN",
        secret=settings.jwt_secret,
        expires_minutes=settings.jwt_expire_minutes,
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in_minutes": settings.jwt_expire_minutes,
        "admin": {
            "email": admin.email,
            "role": "SUPER_ADMIN",
        },
    }


def bootstrap_single_super_admin(
    db: Session, email: str, password: str
) -> dict:
    """Create the single initial SUPER_ADMIN account from env credentials."""
    normalized_email = email.strip().lower()
    if not normalized_email:
        raise ValueError("ADMIN_EMAIL must be set in environment variables.")
    validate_password_strength(password)

    existing_count = db.query(Admin).filter(Admin.role == "SUPER_ADMIN").count()
    if existing_count > 0:
        raise RuntimeError(
            "A SUPER_ADMIN account already exists. Additional admin accounts are prohibited."
        )

    admin = Admin(
        email=normalized_email,
        password_hash=hash_password(password),
        role="SUPER_ADMIN",
        created_at=datetime.now(timezone.utc),
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return {"email": admin.email, "role": admin.role}
