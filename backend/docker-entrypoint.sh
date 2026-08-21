#!/bin/sh
set -eu

# ---------------------------------------------------------------------------
# Container start-up: wait for the database, apply migrations, seed the lookup
# tables, collect static files, then hand over to the given command.
#
# Migrations run here rather than in a separate job because this is a single-service
# deployment; move them to an init container if the API is ever scaled horizontally
# before a release gate exists.
# ---------------------------------------------------------------------------

echo "[entrypoint] waiting for the database…"
python <<'PY'
import os, sys, time
import dj_database_url

url = os.getenv("DATABASE_URL")
if not url:
    print("[entrypoint] DATABASE_URL not set — using the local SQLite fallback.")
    sys.exit(0)

import psycopg

config = dj_database_url.parse(url)
dsn = (
    f"host={config['HOST']} port={config.get('PORT') or 5432} "
    f"dbname={config['NAME']} user={config['USER']} password={config['PASSWORD']}"
)

for attempt in range(1, 31):
    try:
        with psycopg.connect(dsn, connect_timeout=3):
            print("[entrypoint] database is up.")
            break
    except Exception as exc:  # noqa: BLE001 - any connection failure is a retry
        print(f"[entrypoint] attempt {attempt}/30: {exc}")
        time.sleep(2)
else:
    print("[entrypoint] database never became reachable.")
    sys.exit(1)
PY

echo "[entrypoint] applying migrations…"
python manage.py migrate --noinput

echo "[entrypoint] seeding reference data…"
python manage.py seed_reference_data

echo "[entrypoint] collecting static files…"
python manage.py collectstatic --noinput --clear >/dev/null

exec "$@"
