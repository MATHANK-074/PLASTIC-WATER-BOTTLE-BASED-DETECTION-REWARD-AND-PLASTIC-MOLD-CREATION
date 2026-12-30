"""SQLite + FastAPI backend tests for ECO ADMIN (direct local dashboard access)."""

from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.dependencies import get_db
from app.main import app
from app.models.collection import Collection
from app.models.machine import Machine
from app.models.notification import Notification
from app.models.payment import Payment
from app.models.user import User


@pytest.fixture()
def sqlite_db(tmp_path):
    """Create a fresh SQLite database per test with foreign keys enforced."""
    db_file = tmp_path / "test_eco_admin.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _rec):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestSession()

    def _override_get_db():
        session = TestSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    yield db, engine
    db.close()
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture()
def client(sqlite_db):
    return TestClient(app)


def test_sqlite_initialization_and_foreign_key_enforcement(sqlite_db):
    db, engine = sqlite_db
    tables = set(inspect(engine).get_table_names())
    assert {
        "admins",
        "users",
        "collections",
        "payments",
        "machines",
        "notifications",
    }.issubset(tables)

    fk_status = db.execute(text("PRAGMA foreign_keys")).scalar()
    assert fk_status == 1


def test_direct_dashboard_access_and_empty_response(client):
    overview = client.get("/api/dashboard/overview")
    assert overview.status_code == 200
    assert overview.json() == {
        "total_registered_users": 0,
        "total_bottles_collected": 0,
        "total_plastic_weight_kg": 0.0,
        "total_rewards_distributed_inr": 0.0,
        "active_machines": 0,
        "total_machines": 0,
        "pending_payments_count": 0,
        "pending_payments_inr": 0.0,
    }

    trends = client.get("/api/dashboard/collection-trends?period=daily")
    assert trends.status_code == 200
    assert trends.json()["items"] == []

    machines = client.get("/api/dashboard/machine-analytics")
    assert machines.status_code == 200
    assert machines.json()["items"] == []

    rewards = client.get("/api/dashboard/reward-analytics")
    assert rewards.status_code == 200
    assert rewards.json() == {"monthly_rewards": [], "activity_breakdown": []}


def test_user_collection_payment_machine_and_notification_apis(client, sqlite_db):
    db, _ = sqlite_db
    now = datetime(2026, 12, 4, 10, 0, tzinfo=timezone.utc)

    db.add(
        User(
            user_id="USR-101",
            mobile_number="9876543210",
            total_bottles=5,
            total_weight_kg=0.1,
            total_rewards_paise=500,
            created_at=now,
        )
    )
    db.add(
        Machine(
            machine_id="RVM-001",
            name="Central Hub",
            location="Main Concourse",
            status="Online",
            maintenance_status="Normal",
            capacity_pct=40,
            last_reported_at=now,
            created_at=now,
        )
    )
    db.flush()

    db.add(
        Collection(
            collection_id="COL-101",
            transaction_id="TXN-101",
            user_id="USR-101",
            machine_id="RVM-001",
            bottle_quantity=5,
            plastic_weight_kg=0.1,
            reward_amount_paise=500,
            status="Completed",
            collected_at=now,
        )
    )
    db.flush()

    db.add(
        Payment(
            payment_id="PAY-101",
            transaction_id="TXN-101",
            collection_id="COL-101",
            user_id="USR-101",
            amount_paise=500,
            status="Pending",
            created_at=now,
            processed_at=None,
        )
    )
    db.add(
        Notification(
            notification_id="NOTIF-1",
            title="Machine Online",
            message="RVM-001 connected.",
            is_read=False,
            created_at=now,
        )
    )
    db.commit()

    # Dashboard overview
    ov = client.get("/api/dashboard/overview").json()
    assert ov["total_registered_users"] == 1
    assert ov["total_bottles_collected"] == 5
    assert ov["pending_payments_count"] == 1
    assert ov["pending_payments_inr"] == 5.0

    # User API
    u_list = client.get("/api/users")
    assert u_list.status_code == 200
    assert u_list.json()["items"][0]["masked_mobile"] == "******3210"
    assert client.get("/api/users/USR-101").status_code == 200
    assert client.get("/api/users/USR-101/collections").json()["total"] == 1

    # Collection API
    c_list = client.get("/api/collections?status=Completed")
    assert c_list.status_code == 200
    assert c_list.json()["items"][0]["reward_amount"] == 5.0
    assert client.get("/api/collections/COL-101").status_code == 200

    # Payment API
    p_list = client.get("/api/payments?status=Pending")
    assert p_list.status_code == 200
    assert p_list.json()["items"][0]["amount_inr"] == 5.0
    assert client.get("/api/payments/PAY-101").status_code == 200

    # Machine API
    m_list = client.get("/api/machines")
    assert m_list.status_code == 200
    assert m_list.json()["items"][0]["machine_id"] == "RVM-001"
    assert client.get("/api/machines/RVM-001").status_code == 200

    # Notification API
    n_list = client.get("/api/notifications")
    assert n_list.status_code == 200
    assert n_list.json()["unread_count"] == 1
    n_read = client.patch("/api/notifications/NOTIF-1/read")
    assert n_read.status_code == 200
    assert n_read.json()["is_read"] is True


def test_invalid_request_validation(client):
    assert client.get("/api/dashboard/collection-trends?period=yearly").status_code == 422
    assert client.get("/api/users?page=0&limit=500").status_code == 422
    assert client.get("/api/users/NON-EXISTENT").status_code == 404
    assert client.get("/api/collections/NON-EXISTENT").status_code == 404
    assert client.get("/api/payments/NON-EXISTENT").status_code == 404
    assert client.get("/api/machines/NON-EXISTENT").status_code == 404


def test_machine_ingest_duplicate_validation_and_payment_update(client, monkeypatch):
    from app.config import Settings

    monkeypatch.setattr(
        "app.routes.ingest.settings",
        Settings(machine_api_key="test-shared-machine-key"),
    )
    headers = {"X-Machine-Api-Key": "test-shared-machine-key"}

    # Missing or wrong API key rejected
    assert client.post("/api/ingest/collections", json={}).status_code == 401
    assert (
        client.post(
            "/api/ingest/collections",
            json={},
            headers={"X-Machine-Api-Key": "wrong-key"},
        ).status_code
        == 401
    )

    # User registration creates new user, then reuses same user_id
    u1 = client.post(
        "/api/ingest/users",
        headers=headers,
        json={"mobile_number": "9876543210"},
    )
    assert u1.status_code == 200
    assert u1.json()["created"] is True
    uid = u1.json()["user_id"]

    u2 = client.post(
        "/api/ingest/users",
        headers=headers,
        json={"mobile_number": "9876543210"},
    )
    assert u2.status_code == 200
    assert u2.json()["created"] is False
    assert u2.json()["user_id"] == uid

    # Invalid mobile & invalid bottle count rejected
    assert (
        client.post(
            "/api/ingest/collections",
            headers=headers,
            json={
                "mobile_number": "12345",
                "machine_id": "RVM-001",
                "transaction_id": "VEND-BAD-1",
                "bottle_count": 1,
                "collected_at": "2026-12-04T12:00:00Z",
                "reward_amount_paise": 100,
            },
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/ingest/collections",
            headers=headers,
            json={
                "mobile_number": "9876543210",
                "machine_id": "RVM-001",
                "transaction_id": "VEND-BAD-2",
                "bottle_count": 0,
                "collected_at": "2026-12-04T12:00:00Z",
                "reward_amount_paise": 0,
            },
        ).status_code
        == 422
    )

    # Valid collection ingested (client-sent Completed without ref stays Pending)
    ok = client.post(
        "/api/ingest/collections",
        headers=headers,
        json={
            "mobile_number": "9876543210",
            "machine_id": "RVM-001",
            "transaction_id": "VEND-OK-1",
            "bottle_count": 3,
            "weight_grams": 60.0,
            "collected_at": "2026-12-04T12:00:00Z",
            "collection_status": "Completed",
            "reward_amount_paise": 300,
            "payment_status": "Completed",
            "payment_reference_id": None,
        },
    )
    assert ok.status_code == 201
    assert ok.json()["payment_status"] == "Pending"

    # Duplicate transaction_id is rejected (409)
    dup = client.post(
        "/api/ingest/collections",
        headers=headers,
        json={
            "mobile_number": "9876543210",
            "machine_id": "RVM-001",
            "transaction_id": "VEND-OK-1",
            "bottle_count": 3,
            "collected_at": "2026-12-04T12:00:00Z",
            "reward_amount_paise": 300,
        },
    )
    assert dup.status_code == 409

    # Payment update requires payment_reference_id for Completed
    assert (
        client.patch(
            "/api/ingest/payments/VEND-OK-1",
            headers=headers,
            json={"status": "Completed"},
        ).status_code
        == 400
    )

    paid = client.patch(
        "/api/ingest/payments/VEND-OK-1",
        headers=headers,
        json={"status": "Completed", "payment_reference_id": "RZP-REF-999"},
    )
    assert paid.status_code == 200
    assert paid.json()["status"] == "Completed"

    ov = client.get("/api/dashboard/overview").json()
    assert ov["total_bottles_collected"] == 3
    assert ov["total_rewards_distributed_inr"] == 3.0


def test_payment_details_and_payout_workflow(client, sqlite_db, monkeypatch):
    from app.config import Settings

    test_settings = Settings(
        machine_api_key="test-shared-machine-key",
    )
    monkeypatch.setattr("app.routes.ingest.settings", test_settings)
    monkeypatch.setattr("app.services.payout_service.settings", test_settings)

    # Seed collection + pending payment via ingest
    res = client.post(
        "/api/ingest/collections",
        headers={"X-Machine-Api-Key": "test-shared-machine-key"},
        json={
            "mobile_number": "9876543210",
            "machine_id": "RVM-001",
            "transaction_id": "VEND-PAY-1",
            "bottle_count": 2,
            "collected_at": "2026-12-05T01:00:00Z",
            "reward_amount_paise": 200,
        },
    )
    assert res.status_code == 201
    payment_id = res.json()["payment_id"]

    # Main table keeps mobile masked
    masked_list = client.get("/api/payments").json()
    assert masked_list["items"][0]["masked_mobile"] == "******3210"

    # Full details accessible directly without login modal
    det = client.get(f"/api/payments/{payment_id}/details")
    assert det.status_code == 200
    assert det.json()["mobile_number"] == "9876543210"
    assert det.json()["verified_upi_id"] is None
    assert det.json()["accepted_bottle_count"] == 2
    assert det.json()["reward_per_bottle_inr"] == 1.0
    assert det.json()["total_reward_amount_inr"] == 2.0
    assert det.json()["payout_configured"] is False

    # PENDING -> PROCESSING
    proc = client.post(f"/api/payments/{payment_id}/process")
    assert proc.status_code == 200
    assert proc.json()["status"] == "PROCESSING"

    # Unconfigured payout returns 503 and does NOT mark completed
    payout_unconf = client.post(
        f"/api/payments/{payment_id}/payout",
        json={"idempotency_key": "IDEMP-1"},
    )
    assert payout_unconf.status_code == 503
    assert "not configured" in payout_unconf.json()["detail"].lower()

    # Failed provider confirmation
    fail_res = client.post(
        f"/api/payments/{payment_id}/provider-confirm",
        json={"provider_status": "failed", "failure_reason": "Invalid VPA"},
    )
    assert fail_res.status_code == 200
    assert fail_res.json()["status"] == "FAILED"
    assert fail_res.json()["failure_reason"] == "Invalid VPA"

    # Retry -> PROCESSING -> Successful provider confirmation
    client.post(f"/api/payments/{payment_id}/process")
    ok_res = client.post(
        f"/api/payments/{payment_id}/provider-confirm",
        json={
            "provider_status": "processed",
            "provider_reference_id": "RZP-REF-1",
            "provider_transaction_id": "UTR-998877",
        },
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["status"] == "COMPLETED"
    assert ok_res.json()["provider_reference_id"] == "RZP-REF-1"

    # Duplicate payout attempt on COMPLETED payment is blocked (409)
    dup_res = client.post(
        f"/api/payments/{payment_id}/payout",
        json={"idempotency_key": "IDEMP-2"},
    )
    assert dup_res.status_code == 409
