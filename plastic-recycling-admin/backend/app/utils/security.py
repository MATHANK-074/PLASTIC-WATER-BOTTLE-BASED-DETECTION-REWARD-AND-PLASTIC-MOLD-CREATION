"""Security helpers: Argon2 password hashing, JWT tokens, and masking."""

from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
import jwt

_password_hasher = PasswordHasher()
JWT_ALGORITHM = "HS256"


def validate_password_strength(password: str) -> None:
    """Enforce minimum password length for Super Admin credentials."""
    if not password or len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")


def hash_password(password: str) -> str:
    """Hash a plain-text password with Argon2."""
    validate_password_strength(password)
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plain-text password against an Argon2 hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def create_access_token(
    subject: str,
    role: str,
    secret: str,
    expires_minutes: int = 30,
) -> str:
    """Create a signed HS256 JWT access token with UTC expiration."""
    if not secret:
        raise RuntimeError("JWT_SECRET is not configured.")
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=expires_minutes),
    }
    return jwt.encode(payload, secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str, secret: str) -> dict:
    """Decode and validate an HS256 JWT access token."""
    if not secret:
        raise RuntimeError("JWT_SECRET is not configured.")
    return jwt.decode(token, secret, algorithms=[JWT_ALGORITHM])


def mask_mobile_number(mobile_number: str) -> str:
    """Mask all but the last 4 digits of a mobile number."""
    if not mobile_number or len(mobile_number) < 4:
        return "******"
    return f"******{mobile_number[-4:]}"
