#!/bin/sh

set -eu

ADMIN_NAME="${ADMIN_NAME:-admin}"
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"

if [ -z "$ADMIN_EMAIL" ] || [ -z "$ADMIN_PASSWORD" ]; then
  echo "ADMIN_EMAIL and ADMIN_PASSWORD are required" >&2
  exit 1
fi

ADMIN_EMAIL="$(printf '%s' "$ADMIN_EMAIL" | tr '[:upper:]' '[:lower:]')"

export PGPASSWORD="$POSTGRES_PASSWORD"

psql \
  --host=postgres \
  --username="$POSTGRES_USER" \
  --dbname="$POSTGRES_DB" \
  --set=admin_name="$ADMIN_NAME" \
  --set=admin_email="$ADMIN_EMAIL" \
  --set=admin_password="$ADMIN_PASSWORD" \
  --set=ON_ERROR_STOP=1 \
  <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO "User" (
  "id",
  "name",
  "email",
  "password",
  "role",
  "createdAt",
  "updatedAt"
)

VALUES (
  gen_random_uuid(),
  :'admin_name',
  :'admin_email',
  crypt(:'admin_password', gen_salt('bf', 10)),
  'ADMIN'::"Role",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("email") DO UPDATE
SET "role" = 'ADMIN'::"Role",
    "password" = EXCLUDED."password",
    "updatedAt" = CURRENT_TIMESTAMP;
SQL
