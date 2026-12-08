"""Password hashing and opaque bearer-session helpers."""
import hashlib
import hmac
import secrets

PASSWORD_SCHEME = "pbkdf2_sha256"
PASSWORD_ITERATIONS = 600_000


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), PASSWORD_ITERATIONS
    ).hex()
    return f"{PASSWORD_SCHEME}${PASSWORD_ITERATIONS}${salt}${digest}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, iterations, salt, expected = encoded.split("$")
        rounds = int(iterations)
        if scheme != PASSWORD_SCHEME or rounds != PASSWORD_ITERATIONS:
            return False
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt), rounds
        ).hex()
        return hmac.compare_digest(actual, expected)
    except (AttributeError, ValueError, TypeError):
        return False


def password_matches(user: dict, password: str) -> bool:
    if user.get("password_hash"):
        return verify_password(password, user["password_hash"])
    # Legacy documents stored plaintext. Only used for migration.
    legacy = user.get("password")
    return isinstance(legacy, str) and hmac.compare_digest(
        legacy.encode("utf-8"), password.encode("utf-8")
    )


def upgrade_legacy_password(collection, user: dict) -> bool:
    """Replace plaintext atomically; never overwrite a concurrently changed hash."""
    if "password" not in user:
        return False
    if user.get("password_hash"):
        result = collection.update_one(
            {"_id": user["_id"], "password_hash": user["password_hash"],
             "password": user["password"]},
            {"$unset": {"password": ""}},
        )
    else:
        result = collection.update_one(
            {"_id": user["_id"], "password": user["password"],
             "password_hash": {"$exists": False}},
            {"$set": {"password_hash": hash_password(user["password"])},
             "$unset": {"password": ""}},
        )
    return result.modified_count == 1


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
