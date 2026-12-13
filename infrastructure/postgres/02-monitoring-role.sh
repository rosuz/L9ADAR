#!/bin/sh
set -eu

export PGPASSWORD="$POSTGRES_PASSWORD"

psql \
  --host=postgres \
  --username="$POSTGRES_USER" \
  --dbname="$POSTGRES_DB" \
  --set=monitor_user="$POSTGRES_MONITOR_USER" \
  --set=monitor_password="$POSTGRES_MONITOR_PASSWORD" \
  --set=db_name="$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 \
  <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'monitor_user', :'monitor_password')
WHERE NOT EXISTS (
  SELECT 1 FROM pg_roles WHERE rolname = :'monitor_user'
)\gexec

SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', :'monitor_user', :'monitor_password')
\gexec

GRANT pg_monitor TO :"monitor_user";
GRANT CONNECT ON DATABASE :"db_name" TO :"monitor_user";
SQL
