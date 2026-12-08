import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError, PyMongoError
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

try:
    from .security import hash_password, new_session_token, password_matches, token_digest, upgrade_legacy_password
except ImportError:  # uvicorn main:app from backend/
    from security import hash_password, new_session_token, password_matches, token_digest, upgrade_legacy_password

load_dotenv(dotenv_path=Path(__file__).parent / ".env")
SEASON_YEAR = int(os.getenv("SEASON_YEAR", "2026"))
LEGACY_SEASON = int(os.getenv("LEGACY_SEASON", "2025"))
DB_NAME = os.getenv("MONGO_DB_NAME", "decomytree")
SESSION_DAYS = 30
COLORS = {"red", "gold", "blue", "green", "purple", "silver"}
ORNAMENTS = {"ball", "star", "heart", "gift", "bell", "snowflake", "candy", "lantern"}

limiter = Limiter(key_func=get_remote_address)
app = FastAPI()
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
origins += [origin.strip().rstrip("/") for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
            if origin.strip() and origin.strip() != "*"]
app.add_middleware(
    CORSMiddleware, allow_origins=origins, allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

MONGO_URI = os.getenv("MONGO_URI")
MONGO_USER = os.getenv("MONGO_USER")
MONGO_PASSWORD = os.getenv("MONGO_PASSWORD")
MONGO_CLUSTER = os.getenv("MONGO_CLUSTER")
if MONGO_URI and not MONGO_URI.startswith(("mongodb://", "mongodb+srv://")):
    MONGO_URI = None
if not MONGO_URI and MONGO_USER and MONGO_PASSWORD and MONGO_CLUSTER:
    cluster = MONGO_CLUSTER.replace("mongodb+srv://", "").strip("/")
    MONGO_URI = f"mongodb+srv://{quote_plus(MONGO_USER)}:{quote_plus(MONGO_PASSWORD)}@{cluster}/?retryWrites=true&w=majority"

client = db = users_col = trees_col = msgs_col = sessions_col = None
if MONGO_URI:
    try:
        client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000, tz_aware=True)
        client.admin.command("ping")
        db = client[DB_NAME]
        users_col, trees_col, msgs_col, sessions_col = (
            db["users"], db["trees"], db["messages"], db["sessions"]
        )
        sessions_col.create_index("expiresAt", expireAfterSeconds=0)
        sessions_col.create_index("tokenHash", unique=True)
        users_col.create_index("username", unique=True)
    except PyMongoError:
        # Do not print driver error strings which may contain connection details.
        print("Database connection or index setup failed; check configuration and duplicate usernames.")
        client = db = users_col = trees_col = msgs_col = sessions_col = None


def now_utc():
    return datetime.now(timezone.utc)


def check_db():
    if users_col is None or sessions_col is None:
        raise HTTPException(status_code=503, detail="Database unavailable.")


@app.exception_handler(PyMongoError)
def db_error(_request: Request, _exc: PyMongoError):
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=503, content={"detail": "Database unavailable."})


class UserAuth(BaseModel):
    # Do not trim usernames or impose new minimum lengths during legacy login.
    username: str = Field(min_length=1, max_length=256)
    password: str = Field(min_length=1, max_length=1024)


class TreeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class MessageCreate(BaseModel):
    treeId: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1, max_length=300)
    sender: str = Field(max_length=20)
    color: str = Field(max_length=20)
    ornament: str = Field(default="ball", max_length=20)


bearer = HTTPBearer(auto_error=False)


def optional_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    check_db()
    if credentials is None:
        return None
    token = credentials.credentials
    if len(token) > 128:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    session = sessions_col.find_one({"tokenHash": token_digest(token), "expiresAt": {"$gt": now_utc()}})
    if session:
        user = users_col.find_one({"id": session["userId"]}, {"_id": 0, "id": 1, "username": 1})
        if user:
            return user
    raise HTTPException(status_code=401, detail="Invalid or expired session.")


def require_user(user=Depends(optional_user)):
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in.")
    return user


def issue_session(user):
    token = new_session_token()
    sessions_col.insert_one({
        "tokenHash": token_digest(token), "userId": user["id"],
        "expiresAt": now_utc() + timedelta(days=SESSION_DAYS),
    })
    return {"id": user["id"], "username": user["username"], "token": token}


def season_of(tree):
    return tree.get("season", LEGACY_SEASON)


def unlock_at(tree):
    # Midnight UTC on Christmas Day == 05:30 IST.
    return datetime(season_of(tree), 12, 25, tzinfo=timezone.utc)


def find_tree(tree_id):
    check_db()
    tree = trees_col.find_one({"id": tree_id})
    if tree is None:
        raise HTTPException(status_code=404, detail="Tree not found.")
    return tree


def is_owner(tree, user):
    return user is not None and tree["ownerId"] == user["id"]


def tree_view(tree, user):
    # Allow-listed fields only: never return owner IDs or legacy PINs.
    return {
        "id": tree["id"], "name": tree["name"], "createdAt": tree["createdAt"],
        "theme": tree.get("theme", "classic"), "season": season_of(tree),
        "isOwner": is_owner(tree, user), "archived": season_of(tree) != SEASON_YEAR,
        "unlockAt": unlock_at(tree).isoformat(),
    }


@app.get("/")
def read_root():
    check_db()
    return {"status": "DecoMyTree API running & DB Connected", "season": SEASON_YEAR}


@app.get("/season")
def get_season():
    return {"year": SEASON_YEAR}


@app.post("/signup")
@limiter.limit("5/minute")
def signup(request: Request, response: Response, user: UserAuth):
    check_db()
    if not user.username.strip() or len(user.username) > 64 or len(user.password) < 8:
        raise HTTPException(status_code=422, detail="Use a username of 1–64 characters and a password of at least 8 characters.")
    if users_col.find_one({"username": user.username}):
        raise HTTPException(status_code=409, detail="Username already taken.")
    record = {"id": str(uuid.uuid4()), "username": user.username, "password_hash": hash_password(user.password)}
    try:
        users_col.insert_one(record)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Username already taken.")
    response.headers["Cache-Control"] = "no-store"
    return issue_session(record)


@app.post("/login")
@limiter.limit("10/minute")
def login(request: Request, response: Response, user: UserAuth):
    check_db()
    record = users_col.find_one({"username": user.username})
    if not record or not password_matches(record, user.password):
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    if "password" in record:
        upgrade_legacy_password(users_col, record)
        # Re-read to handle a concurrent migration safely.
        record = users_col.find_one({"id": record["id"]})
        if not record or not password_matches(record, user.password):
            raise HTTPException(status_code=401, detail="Invalid credentials.")
    response.headers["Cache-Control"] = "no-store"
    return issue_session(record)


@app.get("/me")
def me(response: Response, user=Depends(require_user)):
    response.headers["Cache-Control"] = "no-store"
    return user


@app.post("/logout")
def logout(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    check_db()
    if credentials:
        sessions_col.delete_one({"tokenHash": token_digest(credentials.credentials)})
    return {"status": "logged out"}


@app.post("/trees")
@limiter.limit("5/minute")
def create_tree(request: Request, tree_in: TreeCreate, user=Depends(require_user)):
    if not tree_in.name.strip():
        raise HTTPException(status_code=422, detail="Tree name cannot be blank.")
    tree = {
        "id": str(uuid.uuid4()), "ownerId": user["id"], "name": tree_in.name.strip(),
        "createdAt": now_utc().isoformat(), "theme": "classic", "season": SEASON_YEAR,
    }
    trees_col.insert_one(tree)
    return tree_view(tree, user)


@app.get("/trees/{tree_id}")
def get_tree(tree_id: str, response: Response, user=Depends(optional_user)):
    response.headers["Cache-Control"] = "no-store"
    return tree_view(find_tree(tree_id), user)


@app.get("/user-trees")
def get_user_trees(response: Response, user=Depends(require_user)):
    response.headers["Cache-Control"] = "no-store"
    trees = list(trees_col.find({"ownerId": user["id"]}))
    trees.sort(key=lambda t: (season_of(t), t["createdAt"]), reverse=True)
    return [tree_view(t, user) for t in trees]


@app.post("/messages")
@limiter.limit("10/minute")
def add_message(request: Request, msg_in: MessageCreate):
    tree = find_tree(msg_in.treeId)
    if season_of(tree) != SEASON_YEAR:
        raise HTTPException(status_code=409, detail="This tree is archived.")
    if not msg_in.content.strip() or msg_in.color not in COLORS or msg_in.ornament not in ORNAMENTS:
        raise HTTPException(status_code=422, detail="Invalid message or ornament color.")
    message = {
        "id": str(uuid.uuid4()), "treeId": tree["id"], "content": msg_in.content,
        "sender": msg_in.sender.strip() or "Anonymous", "color": msg_in.color,
        "ornament": msg_in.ornament,
        "createdAt": now_utc().isoformat(),
    }
    msgs_col.insert_one(message)
    # Messages remain plaintext in MongoDB, not in public API responses.
    return {"id": message["id"], "treeId": tree["id"], "color": message["color"], "ornament": message["ornament"]}


@app.get("/messages/{tree_id}")
def get_messages(tree_id: str, response: Response, user=Depends(optional_user)):
    tree = find_tree(tree_id)
    owner = is_owner(tree, user)
    locked = now_utc() < unlock_at(tree)
    response.headers["Cache-Control"] = "no-store"
    msgs = list(msgs_col.find({"treeId": tree_id}, {"_id": 0}))
    msgs.sort(key=lambda m: m["createdAt"], reverse=True)
    return [{
        "id": m["id"], "treeId": m["treeId"], "color": m["color"],
        "ornament": m.get("ornament", "ball"),
        "createdAt": m["createdAt"], "sender": m["sender"] if owner else None,
        "content": m["content"] if owner and not locked else None,
        "canRead": owner and not locked,
    } for m in msgs]


@app.delete("/messages/{message_id}")
def delete_message(message_id: str, user=Depends(require_user)):
    message = msgs_col.find_one({"id": message_id})
    if message is None:
        raise HTTPException(status_code=404, detail="Message not found.")
    tree = find_tree(message["treeId"])
    if not is_owner(tree, user):
        raise HTTPException(status_code=403, detail="Only the owner may delete messages.")
    if season_of(tree) != SEASON_YEAR:
        raise HTTPException(status_code=409, detail="This tree is archived.")
    if msgs_col.delete_one({"id": message_id, "treeId": tree["id"]}).deleted_count != 1:
        raise HTTPException(status_code=404, detail="Message not found.")
    return {"status": "deleted", "id": message_id}
