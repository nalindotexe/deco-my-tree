# Deco My Tree

React/Vite frontend, FastAPI backend and MongoDB. The 2026 relaunch preserves all existing accounts and memories.

## Data compatibility

Use the **existing** MongoDB database (`decomytree` by default) and its `users`, `trees` and `messages` collections. Do not drop, reset or rename them.

- Existing accounts keep their IDs, usernames and passwords. On successful login, a legacy plaintext password is replaced atomically with a salted PBKDF2-SHA256 hash. New accounts use hashes from the start.
- Unversioned trees are treated as belonging to `LEGACY_SEASON` (2025 by default). Their messages are kept as-is and their original share links continue to work. Owners can read previous seasons' messages; archived trees are read-only.
- New trees carry a `season` field (2026 by default). Messages continue to be saved as plain text in the original collection, associated with the same `treeId`.
- The backend only returns message text to its authenticated owner after midnight UTC on Dec 25 of that tree's season (05:30 IST). Guests see ornament metadata only.
- The `sessions` collection contains hashed random session tokens with a 30-day expiry. A login is required again after upgrading the old frontend. The old PIN field is no longer exposed or collected (there was no working PIN recovery endpoint).
- The database is trusted infrastructure: anyone with direct database credentials can read message text. Restrict those credentials, network access, and backups.

## Deploy for 2026

1. Back up the existing MongoDB database securely. Do **not** restore its old plaintext passwords after migrating them except as part of a carefully planned emergency rollback. Protect and expire backups that contain legacy plaintext passwords.
2. In the existing Render backend service, retain the original MongoDB connection variables (`MONGO_URI`, or `MONGO_USER`, `MONGO_PASSWORD`, and `MONGO_CLUSTER`). Set:
   - `MONGO_DB_NAME=decomytree` (or the **actual existing name** if different)
   - `SEASON_YEAR=2026`
   - `LEGACY_SEASON=2025`
   - `FRONTEND_ORIGINS=https://YOUR-ACTUAL-FRONTEND-DOMAIN` (comma-separated exact origins, not paths; no wildcard)
3. For a Render service rooted at the repository root, build with `pip install -r requirements.txt` and start with `uvicorn backend.main:app --host 0.0.0.0 --port "$PORT"`. If its root is `backend`, use its requirements.txt and `uvicorn main:app --host 0.0.0.0 --port "$PORT"`.
4. On the existing frontend host, set `VITE_API_URL` to the actual HTTPS Render backend origin. Build with `npm ci && npm run build` and publish `dist`.
5. Deploy the backend and frontend together; old frontend owner operations are intentionally no longer supported. Test with a dedicated test account, create a new tree, confirm the archive is present, and verify guest access and message locking. Do not probe real users' messages.
6. Before public relaunch, migrate **all** remaining legacy password fields (see below). The login-time migration is a compatibility fallback, not a substitute for migrating dormant accounts.

The backend creates a unique index on usernames and a TTL index on session expiry. If startup fails, inspect MongoDB connectivity, application credentials/index permissions, and any duplicate legacy usernames before changing data. Do not delete accounts to resolve duplicates.

### One-time password migration

From the repository root with the deployed backend configuration available securely via environment variables or `backend/.env`:

```sh
python -m backend.migrate_passwords
```

This dry run reports only the selected database and count of remaining plaintext password fields. After verifying the database name and securing a backup, explicitly apply:

```sh
python -m backend.migrate_passwords --apply
python -m backend.migrate_passwords
```

The migration preserves account IDs and usernames; it never prints passwords. If some rows are skipped, investigate them individually. Do not commit credentials or an exported database. The old backend is incompatible with migrated password rows; deploy the updated backend before applying the migration.

## Local development

Install Python dependencies into a virtual environment:

```sh
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

Use a dedicated **test** MongoDB database locally, configuring `MONGO_URI` and `MONGO_DB_NAME` in `backend/.env`. Do not point local development or tests at production.

In another terminal:

```sh
npm ci
npm run dev
```

The default local API URL is `http://localhost:8000`. The production default is the old Render URL; set `VITE_API_URL` explicitly on the frontend host if it changes.

## Verification

```sh
pip install pytest mongomock httpx
python -m pytest backend/tests -q
npm run build
```

Tests use an in-memory fake MongoDB database, never production records. Use a staging database for a real MongoDB integration smoke test, particularly indexes, TTL and migration, before merging for production.

## 3D frontend and demo preview

The redesigned interface uses Three.js with actual world-space ornaments and orbit camera.
The snowy world, forest and mountains remain at fixed world coordinates as the camera moves.
A Canvas 2D software renderer projects the same 3D coordinates if WebGL is unavailable.
Drag to orbit, pinch or scroll to zoom, click an ornament or use the decorations list,
toggle auto orbit and reset the camera.

New messages accept an optional `ornament` field (ball, star, heart, gift, bell,
snowflake, candy, lantern); old messages without it render as balls.
No message content encryption or database collection migration is required.

To run the isolated frontend demo, with seeded data and browser-local persistence only:

```sh
VITE_DEMO_MODE=true npm run dev
```

Production builds must **not** set `VITE_DEMO_MODE=true`. The preview owner account
is fake and the demo does not connect to the production backend.

### Reconnect and diagnose MongoDB

In Atlas, open the existing cluster, resume it if paused, and choose Connect → Drivers → Python.
Use a database user with read/write privileges on the existing database, not your Atlas login.
Add the backend service's outbound IP ranges to Atlas Network Access (for local testing, add your
current IP temporarily). If inserting credentials manually, URL-encode special characters in
the username and password. Keep the URI in the backend environment only. Do not use a VITE_
variable for secrets. See [Atlas connection instructions](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).

Copy `backend/.env.example` to `backend/.env` for local testing and edit it securely. Use
the existing database name for the production service; use a separate test database locally.
After installing Python dependencies, run this read-only check from the repository root:

```sh
python -m backend.check_database
```

Expect a successful ping, counts for users/trees/messages, and zero duplicate username groups.
The diagnostic prints counts only and never prints credentials, usernames, or messages. It does
not create indexes or modify records. The password migration dry run also makes no changes.
If the check reports missing collections or unexpected counts, stop and verify the database name.
When the updated backend is deployed, requesting its root URL (/) should return status 200
and the active season; a failed database ping returns 503.

### Frontend hosting (Vercel)

If using Vercel, select Vite, repository root, build command `npm run build`,
install command `npm ci`, and output directory `dist`. In Environment Variables,
set `VITE_API_URL` to your HTTPS Render service URL and leave `VITE_DEMO_MODE` unset
(or false). Rebuild after changing these variables. Add the exact deployed frontend origin
to `FRONTEND_ORIGINS` in Render. Never expose the database URI in Vercel frontend configuration.
For other static hosts, use the same Vite build/output settings.

Test the 2026 branch on staging with dedicated test data before switching the production
frontend and backend. Because old clients cannot read migrated password fields, coordinate
the production deploys and password migration, rather than auto-deploying one side first.
