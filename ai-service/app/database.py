import os

import psycopg
from psycopg.rows import dict_row


CONNECT_TIMEOUT_SECONDS = 5


def connect():
    database_url = os.environ.get("DATABASE_URL")

    if not database_url:
        raise RuntimeError("DATABASE_URL is not set")

    connection = psycopg.connect(
        database_url,
        connect_timeout=CONNECT_TIMEOUT_SECONDS,
        row_factory=dict_row
    )

    connection.read_only = True

    return connection
