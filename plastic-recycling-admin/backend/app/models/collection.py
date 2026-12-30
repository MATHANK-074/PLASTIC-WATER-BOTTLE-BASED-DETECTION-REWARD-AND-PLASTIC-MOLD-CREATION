"""Collection ORM model."""

from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Collection(Base):
    """Bottle collection record table."""

    __tablename__ = "collections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    collection_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    transaction_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("users.user_id", ondelete="RESTRICT"), index=True, nullable=False
    )
    machine_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("machines.machine_id", ondelete="RESTRICT"), index=True, nullable=False
    )
    bottle_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    plastic_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    reward_amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="Pending", index=True, nullable=False)
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
        nullable=False,
    )

    user = relationship("User", back_populates="collections")
    machine = relationship("Machine", back_populates="collections")
    payment = relationship("Payment", back_populates="collection", uselist=False)
