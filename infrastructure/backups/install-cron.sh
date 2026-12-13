#!/bin/sh
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
CRON_LINE="0 3 * * * cd $ROOT_DIR && ./infrastructure/backups/backup.sh >> backups/backup.log 2>&1"

if ! command -v crontab >/dev/null 2>&1; then
  echo "crontab is not installed; cannot install automated backup." >&2
  exit 1
fi

mkdir -p "$ROOT_DIR/backups"

CURRENT="$(crontab -l 2>/dev/null || true)"

if printf '%s\n' "$CURRENT" | grep -Fqx "$CRON_LINE"; then
  echo "L9aDar backup cron entry already installed."
  exit 0
fi

{
  printf '%s\n' "$CURRENT"
  printf '%s\n' "$CRON_LINE"
} | sed '/^$/d' | crontab -

echo "L9aDar backup cron entry installed for user $(id -un)."
