"""Super Admin authentication routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.dependencies import get_current_super_admin, get_db
from app.schemas.auth import AdminLoginRequest, AdminProfile, TokenResponse
from app.services.auth_service import authenticate_super_admin

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
def login(payload: AdminLoginRequest, db: Session = Depends(get_db)) -> dict:
    """Authenticate the single Super Admin and issue a JWT token."""
    return authenticate_super_admin(db, payload.email, payload.password)


@router.get("/me", response_model=AdminProfile)
def get_me(admin: dict = Depends(get_current_super_admin)) -> dict:
    """Return the authenticated Super Admin profile."""
    return admin


@router.post("/logout")
def logout(_admin: dict = Depends(get_current_super_admin)) -> dict:
    """Acknowledge logout (stateless JWT cleared client-side)."""
    return {"message": "Logged out successfully."}
