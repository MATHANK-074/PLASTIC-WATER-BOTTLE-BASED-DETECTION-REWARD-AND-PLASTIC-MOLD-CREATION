"""CLI script to securely bootstrap the single initial SUPER_ADMIN account."""

import sys

from app.config import settings
from app.database import SessionLocal, init_db
from app.services.auth_service import bootstrap_single_super_admin


def main() -> int:
    init_db()
    db = SessionLocal()
    try:
        result = bootstrap_single_super_admin(
            db, settings.admin_email, settings.admin_password
        )
        print(f"Created SUPER_ADMIN account: {result['email']}")
        return 0
    except Exception as exc:
        print(f"Bootstrap failed: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
