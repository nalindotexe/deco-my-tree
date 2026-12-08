"""Optional one-time migration, run only against the intended backed-up DB."""
import argparse

from .main import DB_NAME, users_col
from .security import upgrade_legacy_password


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Actually remove plaintext passwords.")
    args = parser.parse_args()
    if users_col is None:
        raise SystemExit("Database unavailable. Check backend/.env.")
    query = {"password": {"$exists": True}}
    count = users_col.count_documents(query)
    print(f"Database: {DB_NAME}. Accounts containing legacy plaintext password fields: {count}")
    if not args.apply:
        print("Dry run only. Re-run with --apply after making a secure backup.")
        return
    migrated = skipped = 0
    for user in users_col.find(query):
        if not isinstance(user.get("password"), str) and not user.get("password_hash"):
            skipped += 1
            continue
        if upgrade_legacy_password(users_col, user):
            migrated += 1
        else:
            skipped += 1
    print(f"Updated: {migrated}; skipped/conflicting: {skipped}; remaining: {users_col.count_documents(query)}")


if __name__ == "__main__":
    main()
