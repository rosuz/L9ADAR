import logging
from contextlib import asynccontextmanager

import numpy as np
from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from recommendation.dataset import PAIR_FEATURES
from recommendation.engine import recommend
from recommendation.model_store import MODEL_PATH, load_model
from recommendation.train import validate_model

from .schemas import (
    HealthResponse,
    HistoryItem,
    RecommendationRequest,
    RecommendationResponse,
    UserProfile,
)


logger = logging.getLogger(__name__)

SERVICE_NAME = "ai-service"

LOG_FORMAT = "%(asctime)s %(levelname)s %(name)s: %(message)s"
LOG_HANDLER = "ai-service"


def configure_logging():
    package_logger = logging.getLogger("app")

    if any(
        handler.get_name() == LOG_HANDLER
        for handler in package_logger.handlers
    ):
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


def validate_items(schema, items, label):
    valid = []

    for index, item in enumerate(items):
        try:
            valid.append(schema.model_validate(item).model_dump())
        except ValidationError as error:
            problems = ", ".join(
                f"{'.'.join(map(str, problem['loc'])) or 'item'}: "
                f"{problem['type']}"
                for problem in error.errors(
                    include_url=False,
                    include_context=False,
                    include_input=False
                )
            )

            logger.warning(
                "Skipping invalid %s at index %d (%s)",
                label,
                index,
                problems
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


@router.post("/recommendations", response_model=RecommendationResponse)
def recommendations(payload: RecommendationRequest, request: Request):
    candidates = validate_items(UserProfile, payload.candidates, "candidate")
    history = validate_items(HistoryItem, payload.history, "history item")

    ranking = recommend(
        payload.user.model_dump(),
        candidates,
        friend_ids=payload.friend_ids,
        pending_ids=payload.pending_ids,
        history=history,
        model=request.app.state.model,
        rejected_ids=payload.rejected_ids
    )

    return RecommendationResponse(recommendations=ranking)


async def request_validation_error(request, error):
    detail = [
        {
            "type": problem["type"],
            "loc": list(problem["loc"]),
            "msg": problem["msg"]
        }
        for problem in error.errors()
    ]

    return JSONResponse(status_code=422, content={"detail": detail})


def create_app(model_path=MODEL_PATH):
    configure_logging()

    @asynccontextmanager
    async def lifespan(application):
        application.state.model = load_ranking_model(model_path)
        yield

    application = FastAPI(title="L9aDar AI service", lifespan=lifespan)
    application.include_router(router)
    application.add_exception_handler(
        RequestValidationError,
        request_validation_error
    )

    return application


app = create_app()
