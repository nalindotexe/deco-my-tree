import os
from datetime import datetime, timedelta, timezone

import mongomock
import pytest
from fastapi.testclient import TestClient

# Prevent .env or shell credentials from ever connecting to a live database during tests.
for name in ("MONGO_URI", "MONGO_USER", "MONGO_PASSWORD", "MONGO_CLUSTER"):
    os.environ[name] = ""

from backend import main


@pytest.fixture
def app_db(monkeypatch):
    db = mongomock.MongoClient(tz_aware=True).decomytree
    for name, collection in [
        ("users_col", db.users), ("trees_col", db.trees),
        ("msgs_col", db.messages), ("sessions_col", db.sessions),
    ]:
        monkeypatch.setattr(main, name, collection)
    db.users.create_index("username", unique=True)
    monkeypatch.setattr(main, "SEASON_YEAR", 2026)
    monkeypatch.setattr(main, "LEGACY_SEASON", 2025)
    monkeypatch.setattr(main.limiter, "enabled", False)
    monkeypatch.setattr(main, "now_utc", lambda: datetime(2026, 12, 24, 23, 59, tzinfo=timezone.utc))
    return TestClient(main.app), db


def login(client, username="old-user", password="old"):
    return client.post("/login", json={"username": username, "password": password})


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def seed_legacy(db):
    db.users.insert_one({"id": "existing-user", "username": "old-user", "password": "old"})
    db.users.insert_one({"id": "other-user", "username": "other", "password": "old"})
    db.trees.insert_one({
        "id": "old-tree", "ownerId": "existing-user", "name": "2025 tree",
        "pin": "1234", "createdAt": "2025-12-10T00:00:00", "theme": "classic",
    })
    db.messages.insert_one({
        "id": "old-msg", "treeId": "old-tree", "content": "2025 memory",
        "sender": "Friend", "color": "red", "createdAt": "2025-12-11T00:00:00",
    })


def test_existing_account_migrates_without_new_id(app_db):
    client, db = app_db
    seed_legacy(db)
    assert login(client, password="wrong").status_code == 401
    assert db.users.find_one({"id": "existing-user"})["password"] == "old"
    response = login(client)
    assert response.status_code == 200, response.text
    user = response.json()
    assert user["id"] == "existing-user"
    record = db.users.find_one({"id": user["id"]})
    assert "password" not in record
    assert main.password_matches(record, "old")
    assert record["password_hash"] != "old"
    assert login(client).status_code == 200
    assert user["token"] not in str(list(db.sessions.find()))
    assert client.get("/me", headers=auth(user["token"])).json() == {"id": user["id"], "username": "old-user"}


def test_tree_ownership_and_archive(app_db):
    client, db = app_db
    seed_legacy(db)
    token = login(client).json()["token"]
    headers = auth(token)
    assert client.post("/trees", json={"name": "unauthorized", "ownerId": "existing-user"}).status_code == 401
    created = client.post("/trees", json={"name": "New tree", "ownerId": "other-user", "pin": "1234"}, headers=headers)
    assert created.status_code == 200, created.text
    tree = created.json()
    assert tree["season"] == 2026 and tree["isOwner"] and not tree["archived"]
    stored = db.trees.find_one({"id": tree["id"]})
    assert stored["ownerId"] == "existing-user"
    assert "pin" not in tree and "ownerId" not in tree
    assert [t["season"] for t in client.get("/user-trees", headers=headers).json()] == [2026, 2025]
    old_tree = client.get("/trees/old-tree").json()
    assert old_tree["archived"] and old_tree["season"] == 2025
    assert "pin" not in old_tree and "ownerId" not in old_tree
    assert client.get("/user-trees").status_code == 401
    assert client.get("/user-trees/existing-user").status_code == 404
    assert client.get("/messages/old-tree", headers=headers).json()[0]["content"] == "2025 memory"
    assert client.get("/messages/old-tree").json()[0]["content"] is None
    assert client.post("/messages", json={"treeId": "old-tree", "content": "new", "sender": "X", "color": "red"}).status_code == 409
    assert client.delete("/messages/old-msg", headers=headers).status_code == 409
    assert db.messages.find_one({"id": "old-msg"})["content"] == "2025 memory"


def test_messages_remain_plaintext_but_api_respects_lock_and_owner(app_db, monkeypatch):
    client, db = app_db
    seed_legacy(db)
    owner = auth(login(client).json()["token"])
    other = auth(login(client, "other").json()["token"])
    tid = client.post("/trees", headers=owner, json={"name": "New"}).json()["id"]
    data = {"treeId": tid, "content": "Secret in MongoDB", "sender": "Friend", "color": "gold"}
    response = client.post("/messages", json=data)
    assert response.status_code == 200, response.text
    mid = response.json()["id"]
    assert db.messages.find_one({"id": mid})["content"] == data["content"]
    assert "content" not in response.json()
    assert client.get(f"/messages/{tid}", headers=owner).json()[0]["content"] is None
    assert client.get(f"/messages/{tid}", headers=owner).json()[0]["sender"] == "Friend"
    assert client.get(f"/messages/{tid}").json()[0]["sender"] is None
    monkeypatch.setattr(main, "now_utc", lambda: datetime(2026, 12, 25, tzinfo=timezone.utc))
    result = client.get(f"/messages/{tid}", headers=owner).json()[0]
    assert result["content"] == data["content"] and result["canRead"]
    assert client.get(f"/messages/{tid}").json()[0]["content"] is None
    assert client.get(f"/messages/{tid}", headers=other).json()[0]["content"] is None
    assert client.delete(f"/messages/{mid}?user_id=existing-user").status_code == 401
    assert client.delete(f"/messages/{mid}?user_id=existing-user", headers=other).status_code == 403
    assert client.delete(f"/messages/{mid}", headers=owner).status_code == 200


def test_signup_logout_expired_session_and_validation(app_db):
    client, db = app_db
    user = client.post("/signup", json={"username": "new-user", "password": "new-password"}).json()
    assert "password" not in db.users.find_one({"username": "new-user"})
    assert client.get("/me", headers=auth(user["token"])).status_code == 200
    assert client.post("/signup", json={"username": "new-user", "password": "new-password"}).status_code == 409
    assert client.post("/logout", headers=auth(user["token"])).status_code == 200
    assert client.get("/me", headers=auth(user["token"])).status_code == 401
    token = login(client, "new-user", "new-password").json()["token"]
    db.sessions.update_one({"tokenHash": main.token_digest(token)}, {"$set": {"expiresAt": main.now_utc() - timedelta(seconds=1)}})
    assert client.get("/me", headers=auth(token)).status_code == 401
    assert client.post("/messages", json={"treeId": "does-not-exist", "sender": "A", "content": "hi", "color": "red"}).status_code == 404


def test_ornament_metadata_is_optional_and_backwards_compatible(app_db):
    client, db = app_db
    seed_legacy(db)
    assert client.get("/messages/old-tree").json()[0]["ornament"] == "ball"
    owner = auth(login(client).json()["token"])
    tid = client.post("/trees", headers=owner, json={"name": "Decorations"}).json()["id"]
    payload = {"treeId": tid, "content": "Happy holidays", "sender": "A friend", "color": "gold"}
    for kind in ("star", "heart", "gift", "bell", "snowflake", "candy", "lantern"):
        assert client.post("/messages", json={**payload, "ornament": kind}).status_code == 200
    assert client.post("/messages", json={**payload, "ornament": "unknown"}).status_code == 422
    assert {m["ornament"] for m in client.get(f"/messages/{tid}").json()} == {"star", "heart", "gift", "bell", "snowflake", "candy", "lantern"}
    assert db.messages.find_one({"treeId": tid, "ornament": "star"})["content"] == payload["content"]


def test_health_checks_database_connection(app_db, monkeypatch):
    from pymongo.errors import ConnectionFailure

    client, db = app_db
    assert client.get("/").json()["season"] == 2026

    def offline(*args, **kwargs):
        raise ConnectionFailure("test connection down")

    monkeypatch.setattr(type(db), "command", offline)
    assert client.get("/").status_code == 503


def test_migration_dry_run_preserves_passwords(app_db, capsys):
    from backend.migrate_passwords import migrate

    _, db = app_db
    seed_legacy(db)
    migrate(db.users, False)
    assert db.users.count_documents({"password": {"$exists": True}}) == 2
    assert "old-user" not in capsys.readouterr().out
    migrate(db.users, True)
    assert db.users.count_documents({"password": {"$exists": True}}) == 0
    assert main.password_matches(db.users.find_one({"id": "existing-user"}), "old")
