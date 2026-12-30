"""Authentication Pydantic schemas."""

from pydantic import BaseModel, EmailStr, Field


class AdminLoginRequest(BaseModel):
    """Super Admin login credentials."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class AdminProfile(BaseModel):
    """Public Super Admin profile (never includes password hash)."""

    email: EmailStr
    role: str = "SUPER_ADMIN"


class TokenResponse(BaseModel):
    """JWT access token response."""

    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    admin: AdminProfile
