"""Backend environment configuration for ECO ADMIN (SQLite)."""

import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Application configuration loaded from environment variables."""

    app_name: str = "ECO ADMIN — Plastic Recycling Management System"
    database_url: str = (
        os.getenv("DATABASE_URL", "sqlite:///./database/eco_admin.db").strip()
        or "sqlite:///./database/eco_admin.db"
    )
    jwt_secret: str = os.getenv("JWT_SECRET", "").strip()
    jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "30"))
    admin_email: str = os.getenv("ADMIN_EMAIL", "").strip().lower()
    admin_password: str = os.getenv("ADMIN_PASSWORD", "")
    frontend_origin: str = (
        os.getenv("FRONTEND_ORIGIN", "http://127.0.0.1:5174").strip()
        or "http://127.0.0.1:5174"
    )
    machine_api_key: str = os.getenv("MACHINE_API_KEY", "").strip()
    payout_provider: str = os.getenv("PAYOUT_PROVIDER", "razorpayx").strip()
    razorpayx_key_id: str = os.getenv("RAZORPAYX_KEY_ID", "").strip()
    razorpayx_key_secret: str = os.getenv("RAZORPAYX_KEY_SECRET", "").strip()
    razorpayx_account_number: str = os.getenv("RAZORPAYX_ACCOUNT_NUMBER", "").strip()


settings = Settings()
