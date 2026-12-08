"""Read-only database connection and data compatibility check (no private data printed)."""
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from .database_config import DB_NAME, connection_uri


def main():
    try:
        uri = connection_uri()
        if not uri:
            raise SystemExit("No MongoDB credentials configured. See backend/.env.example.")
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            client.admin.command("ping")
            db = client[DB_NAME]
            print(f"Connection successful. Database: {DB_NAME}")
            collections = set(db.list_collection_names())
            for name in ("users", "trees", "messages", "sessions"):
                print(f"{name}: {db[name].count_documents({})} documents" if name in collections else f"{name}: not created")
            duplicates = list(db.users.aggregate([
                {"$group": {"_id": "$username", "count": {"$sum": 1}}},
                {"$match": {"count": {"$gt": 1}}},
                {"$count": "groups"},
            ]))
            n = duplicates[0]["groups"] if duplicates else 0
            print(f"Duplicate username groups: {n}")
            print(f"Accounts with legacy password fields: {db.users.count_documents({'password': {'$exists': True}})}")
            if n:
                raise SystemExit("Resolve duplicate usernames before deploying. Do not delete accounts.")
            if not {"users", "trees", "messages"}.issubset(collections):
                raise SystemExit("Expected collections are missing. Verify the database name before continuing.")
    except (ValueError, PyMongoError):
        raise SystemExit("Database check failed. Verify URI, credentials, Atlas network access, and permissions.") from None


if __name__ == "__main__":
    main()
