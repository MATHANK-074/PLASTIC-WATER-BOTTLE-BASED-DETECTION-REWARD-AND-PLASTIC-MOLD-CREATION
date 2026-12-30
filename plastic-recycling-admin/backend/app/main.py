"""FastAPI entry point for the ECO ADMIN backend (SQLite)."""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import SessionLocal, init_db
from app.routes import (
    auth,
    collections,
    dashboard,
    ingest,
    machines,
    notifications,
    payments,
    users,
)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Create SQLite database and tables automatically at startup."""
    init_db()
    logger.info("SQLite database initialized at %s", settings.database_url)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Backend API for ECO ADMIN — Plastic Recycling Management System.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict:
    """Return service health and live SQLite database connection status."""
    db_connected = False
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        db_connected = True
    except Exception:
        db_connected = False
    finally:
        db.close()

    return {
        "status": "ok" if db_connected else "degraded",
        "service": "eco-admin-backend",
        "database_type": "SQLite",
        "database_connected": db_connected,
    }


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(users.router)
app.include_router(collections.router)
app.include_router(payments.router)
app.include_router(machines.router)
app.include_router(notifications.router)
app.include_router(ingest.router)
