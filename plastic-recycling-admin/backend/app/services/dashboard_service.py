"""SQLite aggregation service for the ECO ADMIN dashboard."""

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.models.collection import Collection
from app.models.machine import Machine
from app.models.payment import Payment
from app.models.user import User


def get_dashboard_overview(db: Session) -> dict:
    """Aggregate KPI metrics directly from SQLite tables."""
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_machines = db.query(func.count(Machine.id)).scalar() or 0
    active_machines = (
        db.query(func.count(Machine.id))
        .filter(Machine.status == "Online")
        .scalar()
        or 0
    )

    col_row = db.query(
        func.coalesce(func.sum(Collection.bottle_quantity), 0),
        func.coalesce(func.sum(Collection.plastic_weight_kg), 0.0),
    ).one()
    total_bottles = int(col_row[0] or 0)
    total_weight_kg = round(float(col_row[1] or 0.0), 2)

    distributed_paise = (
        db.query(func.coalesce(func.sum(Payment.amount_paise), 0))
        .filter(func.upper(Payment.status) == "COMPLETED")
        .scalar()
        or 0
    )

    pending_row = (
        db.query(
            func.count(Payment.id),
            func.coalesce(func.sum(Payment.amount_paise), 0),
        )
        .filter(func.upper(Payment.status) == "PENDING")
        .one()
    )
    pending_count = int(pending_row[0] or 0)
    pending_paise = int(pending_row[1] or 0)

    return {
        "total_registered_users": int(total_users),
        "total_bottles_collected": total_bottles,
        "total_plastic_weight_kg": total_weight_kg,
        "total_rewards_distributed_inr": round(distributed_paise / 100.0, 2),
        "active_machines": int(active_machines),
        "total_machines": int(total_machines),
        "pending_payments_count": pending_count,
        "pending_payments_inr": round(pending_paise / 100.0, 2),
    }


def get_collection_trends(db: Session, period: str = "daily") -> list[dict]:
    """Aggregate bottle collection trends by day, week, or month."""
    fmt = {
        "daily": "%Y-%m-%d",
        "weekly": "%Y-W%W",
        "monthly": "%Y-%m",
    }.get(period, "%Y-%m-%d")

    bucket = func.strftime(fmt, Collection.collected_at).label("bucket")
    rows = (
        db.query(
            bucket,
            func.coalesce(func.sum(Collection.bottle_quantity), 0).label("bottles"),
            func.coalesce(func.sum(Collection.plastic_weight_kg), 0.0).label("weight_kg"),
        )
        .group_by(bucket)
        .order_by(bucket.asc())
        .limit(30)
        .all()
    )

    return [
        {
            "label": row.bucket,
            "bottles": int(row.bottles or 0),
            "weight_kg": round(float(row.weight_kg or 0.0), 2),
        }
        for row in rows
        if row.bucket is not None
    ]


def get_machine_analytics(db: Session) -> list[dict]:
    """Aggregate plastic weight and bottle count per machine."""
    rows = (
        db.query(
            Collection.machine_id,
            func.coalesce(func.sum(Collection.plastic_weight_kg), 0.0).label("weight_kg"),
            func.coalesce(func.sum(Collection.bottle_quantity), 0).label("bottles"),
        )
        .group_by(Collection.machine_id)
        .order_by(func.sum(Collection.plastic_weight_kg).desc())
        .limit(20)
        .all()
    )
    return [
        {
            "machine_id": row.machine_id,
            "weight_kg": round(float(row.weight_kg or 0.0), 2),
            "bottles": int(row.bottles or 0),
        }
        for row in rows
    ]


def get_reward_analytics(db: Session) -> dict:
    """Aggregate monthly reward distribution (in INR) and collection activity."""
    month_bucket = func.strftime("%Y-%m", Payment.created_at).label("month")
    monthly_rows = (
        db.query(
            month_bucket,
            func.coalesce(
                func.sum(
                    case(
                        (func.upper(Payment.status) == "COMPLETED", Payment.amount_paise),
                        else_=0,
                    )
                ),
                0,
            ).label("distributed_paise"),
            func.coalesce(
                func.sum(
                    case(
                        (func.upper(Payment.status) == "PENDING", Payment.amount_paise),
                        else_=0,
                    )
                ),
                0,
            ).label("pending_paise"),
        )
        .group_by(month_bucket)
        .order_by(month_bucket.asc())
        .limit(12)
        .all()
    )

    activity_rows = (
        db.query(Collection.status, func.count(Collection.id).label("count"))
        .group_by(Collection.status)
        .order_by(func.count(Collection.id).desc())
        .all()
    )

    return {
        "monthly_rewards": [
            {
                "month": row.month,
                "distributed": round((row.distributed_paise or 0) / 100.0, 2),
                "pending": round((row.pending_paise or 0) / 100.0, 2),
            }
            for row in monthly_rows
            if row.month is not None
        ],
        "activity_breakdown": [
            {"name": row.status or "Unknown", "value": int(row.count or 0)}
            for row in activity_rows
        ],
    }
