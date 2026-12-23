#!/bin/sh
set -eu

PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
cd "$ROOT_DIR"

RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p backups/postgres backups/media

docker compose exec -T postgres sh -c '
  PGPASSWORD="$POSTGRES_PASSWORD" pg_dump \
    --username="$POSTGRES_USER" \
    --dbname="$POSTGRES_DB" \
    --format=custom
' > "backups/postgres/l9adar-$TIMESTAMP.dump"

docker compose exec -T backend \
  tar -czf - -C /app/media . \
  > "backups/media/media-$TIMESTAMP.tar.gz"

find backups -type f -mtime +"$RETENTION_DAYS" -delete

echo "Backup completed: $TIMESTAMP"
