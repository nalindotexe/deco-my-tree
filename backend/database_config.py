"""Shared database configuration; importing this module never connects to MongoDB."""
import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).parent / ".env")
DB_NAME = os.getenv("MONGO_DB_NAME", "decomytree")


def connection_uri():
    uri = os.getenv("MONGO_URI")
    if uri:
        if not uri.startswith(("mongodb://", "mongodb+srv://")):
            raise ValueError("MONGO_URI must be a MongoDB connection string.")
        return uri
    user, password, cluster = (os.getenv(key) for key in
                               ("MONGO_USER", "MONGO_PASSWORD", "MONGO_CLUSTER"))
    if user and password and cluster:
        cluster = cluster.removeprefix("mongodb+srv://").strip("/")
        return f"mongodb+srv://{quote_plus(user)}:{quote_plus(password)}@{cluster}/?retryWrites=true&w=majority"
    return None
