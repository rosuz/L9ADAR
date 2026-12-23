import logging
from typing import List, Optional

import numpy as np
import psycopg
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from recommendation import repository
from recommendation.dataset import PAIR_FEATURES
from recommendation.engine import recommend
from recommendation.model_store import MODEL_PATH, load_model
from recommendation.preprocessing import PREFERENCE_ENCODINGS
from recommendation.train import validate_model

from . import database
from .auth import get_current_user
from .schemas import (
    HealthResponse,
    HistoryItem,
    PublicProfile,
    UserProfile,
)


logger = logging.getLogger(__name__)

SERVICE_NAME = "ai-service"

LOG_FORMAT = "%(asctime)s %(levelname)s %(name)s: %(message)s"
LOG_HANDLER = "ai-service"


def configure_logging():
    package_logger = logging.getLogger("app")

    for handler in package_logger.handlers:
        if handler.get_name() == LOG_HANDLER:
            return

    handler = logging.StreamHandler()
    handler.set_name(LOG_HANDLER)
    handler.setFormatter(logging.Formatter(LOG_FORMAT))

    package_logger.addHandler(handler)
    package_logger.setLevel(logging.INFO)
    package_logger.propagate = False


def load_ranking_model(path):
    try:
        model = load_model(path)
    except Exception as error:
        raise RuntimeError(
            f"Recommendation model at {path} could not be loaded"
        ) from error

    if model is None:
        logger.warning(
            "No recommendation model at %s: ranking uses "
            "compatibility scores only",
            path
        )
        return None

    if not callable(getattr(model, "predict_proba", None)):
        raise RuntimeError(
            f"Recommendation model at {path} has no predict_proba()"
        )

    try:
        validate_model(model, np.zeros((1, len(PAIR_FEATURES))))
    except Exception as error:
        raise RuntimeError(
            f"Recommendation model at {path} is incompatible: {error}"
        ) from error

    logger.info(
        "Loaded recommendation model from %s (%d features)",
        path,
        model.n_features_in_
    )

    return model


def format_validation_errors(error):
    messages = []
    problems = error.errors(
        include_url=False,
        include_context=False,
        include_input=False
    )

    for problem in problems:
        location = []
        for field in problem["loc"]:
            location.append(str(field))

        name = ".".join(location)
        if not name:
            name = "item"

        messages.append(name + ": " + problem["type"])

    return ", ".join(messages)


def validate_items(schema, items, label):
    valid = []

    for index, item in enumerate(items):
        try:
            valid.append(schema.model_validate(item).model_dump())
        except ValidationError as error:
            logger.warning(
                "Skipping invalid %s at index %d (%s)",
                label,
                index,
                format_validation_errors(error)
            )

    return valid


router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health(request: Request):
    return HealthResponse(
        status="ok",
        service=SERVICE_NAME,
        model_loaded=request.app.state.model is not None
    )


def choose_city(user, requested_city):
    for city in (requested_city, user["city"]):
        if city is not None and city.strip():
            return city.strip()

    return None


def find_missing_fields(user, city):
    missing = []

    if city is None:
        missing.append("city")

    for name, encoding in PREFERENCE_ENCODINGS.items():
        if user[name] not in encoding:
            missing.append("preferences." + name)

    return missing


def add_scores(ranking, profiles):
    profiles_by_id = {}

    for profile in profiles:
        profiles_by_id[profile["id"]] = profile

    results = []

    for item in ranking:
        profile = profiles_by_id.get(item["id"])

        if profile is None:
            continue

        profile["score"] = item["score"]
        results.append(profile)

    return results


@router.get("/api/users/recommendations", response_model=List[PublicProfile])
def recommendations(
    request: Request,
    city: Optional[str] = Query(default=None, max_length=100),
    current_user: dict = Depends(get_current_user)
):
    # The user id comes from the verified token, never from the request.
    user_id = current_user["id"]

    try:
        with database.connect() as connection:
            user = repository.get_user(connection, user_id)

            if user is None:
                raise HTTPException(status_code=404, detail="User not found")

            search_city = choose_city(user, city)
            missing = find_missing_fields(user, search_city)

            if missing:
                return JSONResponse(
                    status_code=409,
                    content={"detail": "Incomplete profile", "missing": missing}
                )

            candidates = validate_items(
                UserProfile,
                repository.get_candidates(connection, search_city),
                "candidate"
            )

            friend_ids = repository.get_friend_ids(connection, user["id"])

            history = validate_items(
                HistoryItem,
                repository.get_history(connection, user["id"]),
                "history item"
            )

            ranking = recommend(
                repository.to_profile(user),
                candidates,
                friend_ids=friend_ids,
                history=history,
                model=request.app.state.model
            )

            if not ranking:
                return []

            ranked_ids = []

            for item in ranking:
                ranked_ids.append(item["id"])

            profiles = repository.get_public_profiles(
                connection,
                user["id"],
                ranked_ids
            )
    except psycopg.OperationalError as error:
        logger.warning("Database unavailable (%s)", type(error).__name__)
        raise HTTPException(status_code=503, detail="Database unavailable")
    except psycopg.Error as error:
        first_line = str(error).strip().split("\n")[0]
        logger.error(
            "Database query failed (%s): %s",
            type(error).__name__,
            first_line
        )
        raise HTTPException(status_code=500, detail="Database query failed")

    return add_scores(ranking, profiles)


async def request_validation_error(request, error):
    detail = []
    for problem in error.errors():
        detail.append({
            "type": problem["type"],
            "loc": list(problem["loc"]),
            "msg": problem["msg"]
        })

    return JSONResponse(status_code=422, content={"detail": detail})


def create_app(model_path=MODEL_PATH):
    configure_logging()
    application = FastAPI(title="L9aDar AI service")

    def load_model_on_startup():
        application.state.model = load_ranking_model(model_path)

    application.add_event_handler("startup", load_model_on_startup)
    application.include_router(router)
    application.add_exception_handler(
        RequestValidationError,
        request_validation_error
    )

    return application


app = create_app()
