#!/bin/sh
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <media-archive.tar.gz> <postgres-dump.dump>" >&2
  exit 1
fi

MEDIA="$1"
DUMP="$2"

if [ ! -f "$MEDIA" ]; then
  MEDIA="backups/media/$1"
fi

if [ ! -f "$DUMP" ]; then
  DUMP="backups/postgres/$2"
fi

docker compose stop backend

docker compose exec -T postgres sh -c '
  PGPASSWORD="$POSTGRES_PASSWORD" pg_restore \
    --username="$POSTGRES_USER" \
    --dbname="$POSTGRES_DB" \
    --clean \
    --if-exists \
    --no-owner
' < "$DUMP"

docker compose run --rm -T --no-deps --entrypoint sh backend -c '
  set -eu
  rm -rf /tmp/l9adar-media
  mkdir -p /tmp/l9adar-media
  tar -xzf - -C /tmp/l9adar-media
  find /app/media -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  cp -a /tmp/l9adar-media/. /app/media/
' < "$MEDIA"

docker compose start backend
echo "Restore completed."
