import logging
import os
from typing import Optional

import httpx
from fastapi import Header, HTTPException


logger = logging.getLogger(__name__)

AUTH_TIMEOUT_SECONDS = 5


def read_error_message(response):
    # Reuse the message Express sent, for example "Invalid or expired token".
    try:
        body = response.json()
    except ValueError:
        body = None

    if isinstance(body, dict) and isinstance(body.get("error"), str):
        return body["error"]

    return "Invalid or expired token"


def get_current_user(authorization: Optional[str] = Header(default=None)):
    # The token is never checked here: Express checks it in GET /api/users/me.
    if authorization is None or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication token required")

    if authorization[len("Bearer "):].strip() == "":
        raise HTTPException(status_code=401, detail="Authentication token required")

    backend_url = os.environ.get("BACKEND_URL")

    if not backend_url:
        logger.error("BACKEND_URL is not set")
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    try:
        response = httpx.get(
            backend_url + "/api/users/me",
            headers={"Authorization": authorization},
            timeout=AUTH_TIMEOUT_SECONDS
        )
    except httpx.HTTPError as error:
        logger.warning("Authentication service unreachable (%s)", type(error).__name__)
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=response.status_code,
            detail=read_error_message(response)
        )

    if response.status_code != 200:
        logger.warning("Authentication service returned HTTP %d", response.status_code)
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    try:
        user = response.json()
    except ValueError:
        logger.warning("Authentication service returned invalid JSON")
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    if not isinstance(user, dict) or not isinstance(user.get("id"), str) or not user["id"]:
        logger.warning("Authentication service returned no user id")
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    return user
