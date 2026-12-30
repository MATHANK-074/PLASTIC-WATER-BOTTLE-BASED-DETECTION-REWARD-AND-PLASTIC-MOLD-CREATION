"""Environment configuration for the FastAPI backend."""

import os
from dataclasses import dataclass
from dotenv import load_dotenv

# Load variables from backend/.env if present
load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables."""

    app_name: str = os.getenv("APP_NAME", "Automated Localized Plastic Recycler")
    app_env: str = os.getenv("APP_ENV", "development")
    host: str = os.getenv("HOST", "127.0.0.1")
    port: int = int(os.getenv("PORT", "8000"))
    cors_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    )
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./recycler.db")
    reward_per_bottle_inr: int = int(os.getenv("REWARD_PER_BOTTLE_INR", "5"))
    yolo_model_path: str = os.getenv("YOLO_MODEL_PATH", "yolo11n.pt")
    yolo_target_class_id: int = int(os.getenv("YOLO_TARGET_CLASS_ID", "39"))
    yolo_confidence_threshold: float = float(
        os.getenv("YOLO_CONFIDENCE_THRESHOLD", "0.10")
    )
    machine_id: str = os.getenv("MACHINE_ID", "RVM-001").strip() or "RVM-001"
    admin_portal_api_url: str = (
        os.getenv("ADMIN_PORTAL_API_URL", "http://127.0.0.1:8001")
        .strip()
        .rstrip("/")
    )
    admin_portal_api_key: str = os.getenv("ADMIN_PORTAL_API_KEY", "").strip()
    admin_portal_timeout_seconds: float = float(
        os.getenv("ADMIN_PORTAL_TIMEOUT_SECONDS", "5.0")
    )
    nodemcu_base_url: str = (
        os.getenv("NODEMCU_BASE_URL", "").strip().rstrip("/")
    )
    nodemcu_timeout_seconds: float = float(
        os.getenv("NODEMCU_TIMEOUT_SECONDS", "2.0")
    )


settings = Settings()
