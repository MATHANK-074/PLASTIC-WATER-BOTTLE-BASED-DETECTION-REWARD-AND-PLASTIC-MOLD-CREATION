"""ORM models for persistent vending session records and Admin sync queue."""

from sqlalchemy import Column, Integer, String, Text

from app.database import Base


class ActiveVendingSession(Base):
    """Tracks active vending sessions and their Eco Admin user_id on the machine."""

    __tablename__ = "active_vending_sessions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    session_id = Column(String(64), unique=True, index=True, nullable=False)
    user_id = Column(String(64), nullable=True)
    mobile_number = Column(String(10), nullable=False)
    accepted_bottle_count = Column(Integer, nullable=False, default=0)
    status = Column(String(24), nullable=False, default="ACTIVE")
    created_at = Column(String(64), nullable=False)


class VendingSession(Base):
    """Persistent record of a completed plastic recycling vending session."""

    __tablename__ = "vending_sessions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    session_id = Column(String(64), unique=True, index=True, nullable=False)
    mobile_number = Column(String(10), nullable=False)
    accepted_bottle_count = Column(Integer, nullable=False)
    reward_per_bottle_inr = Column(Integer, nullable=False)
    total_reward_amount = Column(Integer, nullable=False)
    created_at = Column(String(64), nullable=False)
    completed_at = Column(String(64), nullable=False)
    reward_request_status = Column(
        String(32), nullable=False, default="PENDING_ADMIN"
    )


class PendingAdminSync(Base):
    """Local retry queue when the Admin Portal is offline or unreachable."""

    __tablename__ = "pending_admin_sync"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    transaction_id = Column(String(64), unique=True, index=True, nullable=False)
    payload_json = Column(Text, nullable=False)
    status = Column(String(24), nullable=False, default="PENDING", index=True)
    retry_count = Column(Integer, nullable=False, default=0)
    last_error = Column(String(255), nullable=False, default="")
    created_at = Column(String(64), nullable=False)
    synced_at = Column(String(64), nullable=True)
