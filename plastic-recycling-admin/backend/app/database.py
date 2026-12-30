"""SQLite + SQLAlchemy 2 database engine, foreign-key enforcement, and session."""

from pathlib import Path
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings


def _ensure_sqlite_directory(database_url: str) -> None:
    """Create parent directory for SQLite file if needed."""
    if database_url.startswith("sqlite:///"):
        raw_path = database_url.removeprefix("sqlite:///")
        if raw_path and raw_path != ":memory:":
            Path(raw_path).expanduser().resolve().parent.mkdir(
                parents=True, exist_ok=True
            )


_ensure_sqlite_directory(settings.database_url)

connect_args = (
    {"check_same_thread": False}
    if settings.database_url.startswith("sqlite")
    else {}
)

engine = create_engine(settings.database_url, connect_args=connect_args)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    """Enforce SQLite foreign key constraints on every connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def _apply_safe_sqlite_migrations() -> None:
    """Add new columns to existing SQLite tables without deleting records."""
    migrations = {
        "users": {
            "verified_upi_id": "VARCHAR(120)",
        },
        "payments": {
            "provider_reference_id": "VARCHAR(120)",
            "provider_transaction_id": "VARCHAR(120)",
            "failure_reason": "VARCHAR(500)",
            "idempotency_key": "VARCHAR(120)",
            "updated_at": "DATETIME",
        },
    }
    with engine.begin() as conn:
        for table_name, columns in migrations.items():
            existing_cols = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_type in columns.items():
                if col_name not in existing_cols:
                    conn.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}")
                    )


def init_db() -> None:
    """Import all models, create tables, and apply non-destructive migrations."""
    from app.models import (  # noqa: F401
        admin,
        collection,
        machine,
        notification,
        payment,
        user,
    )

    Base.metadata.create_all(bind=engine)
    if settings.database_url.startswith("sqlite"):
        _apply_safe_sqlite_migrations()
