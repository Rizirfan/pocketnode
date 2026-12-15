"""Admin CLI to create PocketNode user or admin accounts."""

import argparse
from getpass import getpass
import os
from pathlib import Path
import sys

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "backend"))
sys.path.insert(0, str(BASE_DIR / "server"))

from supervisor import load_dotenv
from user_db import DuplicateUserError, create_user_db


def _resolve_auth_db_path() -> Path:
    raw = os.environ.get("AUTH_DB_PATH", "").strip()
    if not raw:
        return (BASE_DIR / "users.db").resolve()
    p = Path(raw).expanduser()
    return (p if p.is_absolute() else (BASE_DIR / p)).resolve()


def _open_user_db():
    load_dotenv(BASE_DIR / ".env")
    db_path = _resolve_auth_db_path()
    pb_url = os.environ.get("POCKETBASE_URL", "").strip().rstrip("/")
    pb_email = os.environ.get("POCKETBASE_ADMIN_EMAIL", "").strip()
    pb_password = os.environ.get("POCKETBASE_ADMIN_PASSWORD", "")
    fallback_sqlite = os.environ.get("POCKETBASE_FALLBACK_SQLITE", "1").strip().lower() not in {
        "0",
        "false",
        "no",
        "off",
    }
    return create_user_db(
        db_path,
        pb_url=pb_url,
        pb_email=pb_email,
        pb_password=pb_password,
        fallback_sqlite=fallback_sqlite,
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create a PocketNode user or admin account (admin host access).",
    )
    parser.add_argument("-u", "--username", help="Username (3-32 chars: letters, digits, ., _, -)")
    parser.add_argument("-p", "--password", help="Password (at least 8 characters; prompted if omitted)")
    parser.add_argument(
        "-r",
        "--role",
        choices=("user", "admin"),
        default="user",
        help="Account role (default: user)",
    )
    parser.add_argument("--list", action="store_true", help="List existing accounts and exit")
    args = parser.parse_args()

    db = _open_user_db()
    primary_admin = os.environ.get("MEDIA_USER", "admin").strip() or "admin"
    try:
        if args.list:
            print(f"Primary .env admin: {primary_admin} (role: admin)")
            users = db.list_users()
            if not users:
                print("No additional accounts in user database.")
            for u in users:
                print(f"- {u['username']} (role: {u['role']})")
            return 0

        username = (args.username or "").strip()
        if not username:
            username = input("Username: ").strip()

        password = args.password
        if not password:
            password = getpass("Password (min 8 chars): ")
            confirm = getpass("Confirm password: ")
            if password != confirm:
                print("Error: Passwords do not match.", file=sys.stderr)
                return 1

        created = db.create_user(
            username,
            password,
            role=args.role,
            reserved_usernames={primary_admin},
        )
        print(
            f"[PocketNode] Created {created['role']} account '{created['username']}' "
            f"(store={getattr(db, 'backend', 'sqlite')})."
        )
        return 0
    except DuplicateUserError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
