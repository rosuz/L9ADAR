"""API tests.

Run from ai-service/ with the virtual environment (needs FastAPI and httpx):
    .venv/bin/python test_api.py

Every app starts on a temporary model file: the production model is
never loaded. The functions are named test_* so pytest can collect them.
"""
import io
import json
import logging
import re
import tempfile
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from unittest import mock

import numpy as np
from fastapi.testclient import TestClient
from sklearn.linear_model import LogisticRegression

from app import main
from app.main import create_app
from app.schemas import HistoryItem, LivingPreferences
from data.generate_dataset import generate_labels, generate_pairs, generate_users
from recommendation.engine import recommend
from recommendation.interactions import INTERACTION_WEIGHTS
from recommendation.model_store import save_model
from recommendation.preprocessing import PREFERENCE_ENCODINGS
from recommendation.train import train_model


PREFERENCES = {
    "cleanliness": "Very tidy",
    "sociability": "I enjoy a mix of both",
    "atmosphere": "Quiet most of the time",
    "smoking": "Smoke-free home",
    "guests": "Occasional guests with a heads-up",
    "pets": "No pets"
}


def profile(id, budget=2000, **preferences):
    return {
        "id": id,
        "budget": budget,
        "preferences": {**PREFERENCES, **preferences}
    }


# Same profiles as test.py.
USER = profile("user-1")
HAMZA = profile("user-2")
OMAR = profile(
    "user-3",
    None,
    cleanliness="Mostly tidy",
    sociability="I like spending time together",
    atmosphere="Quiet during the week",
    smoking="Outside only",
    guests="Regular guests are fine",
    pets="I have a pet"
)
KARIM = profile(
    "user-4",
    cleanliness="Relaxed about tidiness",
    atmosphere="A lively home is fine",
    smoking="Smoking is fine"
)

CANDIDATES = [OMAR, KARIM, HAMZA]

HISTORY = [
    {"candidate": HAMZA, "actions": ["save_roommate", "friend_request"]},
    {"candidate": OMAR, "actions": ["message"]}
]

COLD_START = [
    {"id": "user-2", "score": 100.0},
    {"id": "user-4", "score": 45.0},
    {"id": "user-3", "score": 44.44}
]

PERSONALIZED = [
    {"id": "user-2", "score": 97.33},
    {"id": "user-3", "score": 47.41},
    {"id": "user-4", "score": 46.0}
]


def assert_raises(error, function, *args):
    try:
        function(*args)
    except error as raised:
        return str(raised)

    raise AssertionError(
        f"{function.__name__} did not raise {error.__name__}"
    )


@lru_cache(maxsize=None)
def fitted_pipeline():
    users = generate_users(30)
    model, _, _ = train_model(generate_labels(generate_pairs(users)))

    return model


class WarningRecords(logging.Handler):
    def __init__(self):
        super().__init__(logging.WARNING)
        self.messages = []

    def emit(self, record):
        self.messages.append(record.getMessage())


@contextmanager
def model_file(model=None, content=None):
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "roommate_model.joblib"

        if model is not None:
            save_model(model, path)

        if content is not None:
            path.write_bytes(content)

        yield path


@contextmanager
def log_output():
    """Sends the service's own log handler into a buffer."""
    handler = next(
        handler for handler in logging.getLogger("app").handlers
        if handler.get_name() == main.LOG_HANDLER
    )

    buffer = io.StringIO()
    previous = handler.setStream(buffer)

    try:
        yield buffer
    finally:
        handler.setStream(previous)


@contextmanager
def running(model=None, content=None, **client_options):
    """Starts the app, lifespan included, and records its warnings."""
    records = WarningRecords()
    main.logger.addHandler(records)

    try:
        with log_output(), model_file(model, content) as path:
            with TestClient(create_app(path), **client_options) as client:
                yield client, records.messages
    finally:
        main.logger.removeHandler(records)


def start_app(model=None, content=None):
    with running(model, content):
        pass


def post(client, user=USER, candidates=CANDIDATES, **fields):
    return client.post(
        "/recommendations",
        json={"user": user, "candidates": candidates, **fields}
    )


def ids(response):
    assert response.status_code == 200, response.text

    return [item["id"] for item in response.json()["recommendations"]]


def without(mapping, key):
    return {name: value for name, value in mapping.items() if name != key}


def skipped(warnings):
    return [message for message in warnings if message.startswith("Skipping")]


def test_health_with_model():
    with running(fitted_pipeline()) as (client, warnings):
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "ai-service",
        "model_loaded": True
    }
    assert warnings == []


def test_health_without_model():
    with running() as (client, warnings):
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "ai-service",
        "model_loaded": False
    }
    assert len(warnings) == 1
    assert "compatibility scores only" in warnings[0]


def test_valid_recommendation_request():
    model = fitted_pipeline()

    with running(model) as (client, warnings):
        response = post(client, history=HISTORY)

    assert response.status_code == 200
    assert response.json() == {
        "recommendations": recommend(
            USER, CANDIDATES, history=HISTORY, model=model
        )
    }

    # The model takes part: the answer differs from compatibility only.
    assert response.json()["recommendations"] != PERSONALIZED
    assert warnings == []


def test_empty_candidates():
    with running(fitted_pipeline()) as (client, _):
        assert post(client, candidates=[]).json() == {"recommendations": []}

        # Nothing left after filtering.
        response = post(client, candidates=[USER, HAMZA], friend_ids=["user-2"])

        assert response.json() == {"recommendations": []}


def test_missing_optional_budget():
    model = fitted_pipeline()

    user = {**USER, "budget": None}
    hamza = without(HAMZA, "budget")

    with running(model) as (client, warnings):
        response = post(client, user=user, candidates=[hamza, OMAR])

    assert response.status_code == 200
    assert response.json() == {
        "recommendations": recommend(
            user, [{**hamza, "budget": None}, OMAR], model=model
        )
    }
    assert warnings == []


def test_missing_required_preferences():
    with running() as (client, warnings):
        for name in PREFERENCE_ENCODINGS:
            user = {**USER, "preferences": without(PREFERENCES, name)}

            assert post(client, user=user).status_code == 422

            karim = {**KARIM, "preferences": without(KARIM["preferences"], name)}

            assert ids(post(client, candidates=[karim, HAMZA])) == ["user-2"]

        assert post(client, user=without(USER, "preferences")).status_code == 422
        assert post(client, user={**USER, "preferences": {}}).status_code == 422

    assert len(skipped(warnings)) == len(PREFERENCE_ENCODINGS)


def test_invalid_current_user():
    invalid_users = [
        {**USER, "id": ""},
        {**USER, "id": "   "},
        {**USER, "id": 1},
        without(USER, "id"),
        {**USER, "preferences": None},
        "user-1",
        None,
        []
    ]

    with running() as (client, _):
        for user in invalid_users:
            response = post(client, user=user)

            assert response.status_code == 422
            assert response.json()["detail"][0]["loc"][:2] == ["body", "user"]


def test_malformed_request():
    with running() as (client, _):
        def send(**options):
            return client.post("/recommendations", **options).status_code

        assert send(json={"candidates": CANDIDATES}) == 422
        assert send(json={"user": USER}) == 422
        assert send(json={"user": USER, "candidates": "user-2"}) == 422
        assert send(json={"user": USER, "candidates": [], "history": {}}) == 422
        assert send(json={"user": USER, "candidates": [], "friend_ids": "user-2"}) == 422
        assert send(json={"user": USER, "candidates": [], "pending_ids": [1]}) == 422
        assert send(json=[USER]) == 422
        assert send(
            content="{not json",
            headers={"content-type": "application/json"}
        ) == 422


def test_invalid_budget():
    with running() as (client, warnings):
        for budget in (-1, 5000.01, "2000", True, [2000]):
            assert post(client, user={**USER, "budget": budget}).status_code == 422

            karim = {**KARIM, "budget": budget}

            assert ids(post(client, candidates=[karim, HAMZA])) == ["user-2"]

        # Python's JSON parser reads NaN and Infinity: they must give 422,
        # not a 500 from writing NaN back into the error response.
        for literal in ("NaN", "Infinity", "-Infinity"):
            body = json.dumps({"user": USER, "candidates": []}).replace(
                '"budget": 2000', f'"budget": {literal}', 1
            )

            response = client.post(
                "/recommendations",
                content=body,
                headers={"content-type": "application/json"}
            )

            assert response.status_code == 422
            assert response.json()["detail"][0]["type"] == "finite_number"

        # The bounds are valid budgets.
        for budget in (0, 5000, 2500.5):
            assert post(client, user={**USER, "budget": budget}).status_code == 200

    assert len(skipped(warnings)) == 5


def test_invalid_categorical_values():
    with running() as (client, warnings):
        for name in PREFERENCE_ENCODINGS:
            for value in ("Spotless", "very tidy", "", None, 0):
                preferences = {**PREFERENCES, name: value}

                response = post(client, user={**USER, "preferences": preferences})

                assert response.status_code == 422

                # The 422 body lists allowed values, never the submitted ones.
                assert all("input" not in d for d in response.json()["detail"])
                assert "Spotless" not in response.text

                karim = {**KARIM, "preferences": {**KARIM["preferences"], name: value}}

                assert ids(post(client, candidates=[karim, HAMZA])) == ["user-2"]

    assert len(skipped(warnings)) == len(PREFERENCE_ENCODINGS) * 5


def test_schema_options_come_from_engine_tables():
    schema = LivingPreferences.model_json_schema()["properties"]

    assert list(schema) == list(PREFERENCE_ENCODINGS)

    for name, encoding in PREFERENCE_ENCODINGS.items():
        assert schema[name]["enum"] == list(encoding)

    actions = HistoryItem.model_json_schema()["properties"]["actions"]

    assert actions["items"]["enum"] == list(INTERACTION_WEIGHTS)


def test_invalid_candidates_skipped():
    candidates = [
        HAMZA,
        {**KARIM, "preferences": {**KARIM["preferences"], "smoking": "Spotless"}},
        {**OMAR, "budget": 99999},
        without(KARIM, "id"),
        "user-5",
        None,
        42,
        profile("user-6")
    ]

    with running(fitted_pipeline()) as (client, warnings):
        response = post(client, candidates=candidates)

    # The two valid candidates tie: the candidate id decides.
    assert ids(response) == ["user-2", "user-6"]
    assert len(warnings) == 6
    assert all("Skipping invalid candidate at index" in message for message in warnings)

    # Field paths and error types only: no submitted value or id.
    for message in warnings:
        for secret in ("Spotless", "99999", "user-3", "user-4", "user-5", "Very tidy"):
            assert secret not in message

    assert "preferences.smoking: literal_error" in warnings[0]


def test_invalid_history_items_skipped():
    model = fitted_pipeline()

    # Omar's item is the valid one: Hamza's profile equals the user's,
    # so a history of Hamza alone would not change anything.
    history = [
        HISTORY[1],
        {"candidate": KARIM, "actions": ["message", "like"]},
        {"candidate": {**OMAR, "budget": -5}, "actions": ["message"]},
        {"actions": ["message"]},
        "save_roommate"
    ]

    with running(model) as (client, warnings):
        response = post(client, history=history)

    expected = recommend(USER, CANDIDATES, history=HISTORY[1:], model=model)

    assert response.json() == {"recommendations": expected}

    # The valid item was applied.
    assert expected != recommend(USER, CANDIDATES, model=model)

    assert len(warnings) == 4
    assert all("Skipping invalid history item" in message for message in warnings)
    assert "actions.1: literal_error" in warnings[0]


def test_friend_filtering():
    with running(fitted_pipeline()) as (client, _):
        response = post(client, friend_ids=["user-2", "user-9"])

    assert sorted(ids(response)) == ["user-3", "user-4"]


def test_pending_request_filtering():
    with running(fitted_pipeline()) as (client, _):
        response = post(client, pending_ids=["user-3"])

    assert sorted(ids(response)) == ["user-2", "user-4"]


def test_api_forwards_rejected_ids():
    model = fitted_pipeline()

    with running(model) as (client, _):
        rejected = post(client, history=HISTORY, rejected_ids=["user-4"])
        combined = post(
            client,
            candidates=[USER, *CANDIDATES, profile("user-5")],
            friend_ids=["user-2"],
            pending_ids=["user-3"],
            rejected_ids=["user-4"]
        )

    assert rejected.json() == {
        "recommendations": recommend(
            USER, CANDIDATES, history=HISTORY, model=model, rejected_ids=["user-4"]
        )
    }
    assert "user-4" not in ids(rejected)
    assert ids(combined) == ["user-5"]


def test_invalid_rejected_ids():
    with running() as (client, _):
        for rejected_ids in ([""], ["   "], [1], [None], [["user-4"]], "user-4", None, {}):
            response = post(client, rejected_ids=rejected_ids)

            assert response.status_code == 422
            assert response.json()["detail"][0]["loc"][:2] == ["body", "rejected_ids"]


def test_request_without_rejected_ids():
    with running(fitted_pipeline()) as (client, _):
        without_field = post(client, history=HISTORY)
        empty = post(client, history=HISTORY, rejected_ids=[])

    assert without_field.status_code == 200
    assert without_field.json() == empty.json()
    assert len(ids(without_field)) == 3


def test_self_filtering():
    with running(fitted_pipeline()) as (client, _):
        response = post(client, candidates=[USER, *CANDIDATES])

    assert "user-1" not in ids(response)
    assert len(ids(response)) == 3


def test_model_loaded_once_per_lifespan():
    with log_output(), model_file(fitted_pipeline()) as path:
        with mock.patch.object(main, "load_model", wraps=main.load_model) as loader:
            application = create_app(path)

            # Creating the app does not load anything.
            assert loader.call_count == 0

            with TestClient(application) as client:
                for _ in range(3):
                    assert post(client).status_code == 200
                    assert client.get("/health").json()["model_loaded"] is True

            assert loader.call_count == 1

            # A new lifespan, as in a new worker, loads it again.
            with TestClient(application) as client:
                assert post(client).status_code == 200

            assert loader.call_count == 2
            loader.assert_called_with(path)


def test_multiple_recommendation_requests():
    model = fitted_pipeline()

    with running(model) as (client, _):
        first = post(client).json()
        personalized = post(client, history=HISTORY).json()
        again = post(client).json()
        single = post(client, candidates=[KARIM]).json()

    # Requests share no state: history from one does not leak into the next.
    assert first == again
    assert first != personalized

    assert first == {"recommendations": recommend(USER, CANDIDATES, model=model)}
    assert personalized == {
        "recommendations": recommend(USER, CANDIDATES, history=HISTORY, model=model)
    }
    assert single == {"recommendations": recommend(USER, [KARIM], model=model)}


def test_missing_model_fallback():
    with running() as (client, _):
        assert post(client).json() == {"recommendations": COLD_START}
        assert post(client, history=HISTORY).json() == {
            "recommendations": PERSONALIZED
        }


def test_incompatible_model_startup_failure():
    rng = np.random.default_rng(0)
    labels = [0, 1] * 10

    four_features = LogisticRegression().fit(rng.random((20, 4)), labels)

    # Seven features, but nothing to fill a missing budget.
    no_imputer = LogisticRegression().fit(rng.random((20, 7)), labels)

    cases = [
        (four_features, None, "incompatible"),
        (no_imputer, None, "incompatible"),
        ({"weights": [0.2, 0.15]}, None, "predict_proba"),
        (None, b"not a joblib file", "could not be loaded")
    ]

    for model, content, reason in cases:
        message = assert_raises(RuntimeError, start_app, model, content)

        assert reason in message


def test_response_structure():
    with running(fitted_pipeline()) as (client, _):
        response = post(client, history=HISTORY)

        # beta and the model are not part of the API.
        assert post(client, history=HISTORY, beta=0).json() == response.json()
        assert '"beta"' not in json.dumps(client.app.openapi())

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"

    body = response.json()

    assert list(body) == ["recommendations"]
    assert len(body["recommendations"]) == 3

    for item in body["recommendations"]:
        assert list(item) == ["id", "score"]
        assert isinstance(item["id"], str)
        assert isinstance(item["score"], float)

    scores = [item["score"] for item in body["recommendations"]]

    assert scores == sorted(scores, reverse=True)


def test_scores_between_0_and_100():
    users = generate_users(30)

    with running(fitted_pipeline()) as (client, warnings):
        response = post(client, user=users[0], candidates=users[1:])

    scores = [item["score"] for item in response.json()["recommendations"]]

    assert len(scores) == 29
    assert all(0 <= score <= 100 for score in scores)
    assert warnings == []


def test_model_errors_not_exposed():
    class FailingModel:
        def predict_proba(self, X):
            raise RuntimeError("internal model detail")

    with running(raise_server_exceptions=False) as (client, _):
        client.app.state.model = FailingModel()

        response = post(client)

    assert response.status_code == 500
    assert "internal model detail" not in response.text


LOG_LINE = re.compile(
    r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3} "
    r"(INFO|WARNING) app\.main: \S"
)


def test_logging_format_and_single_handler():
    root = logging.getLogger()
    root_handlers = list(root.handlers)

    for _ in range(3):
        create_app()

    package_logger = logging.getLogger("app")

    assert [h.get_name() for h in package_logger.handlers] == [main.LOG_HANDLER]
    assert package_logger.propagate is False
    assert root.handlers == root_handlers

    # A root handler, as a log config might add, gets no second copy.
    root_records = WarningRecords()
    root.addHandler(root_records)

    try:
        with log_output() as output:
            with model_file(fitted_pipeline()) as path, TestClient(create_app(path)):
                pass

            with model_file() as path, TestClient(create_app(path)):
                pass
    finally:
        root.removeHandler(root_records)

    lines = output.getvalue().splitlines()

    assert root_records.messages == []
    assert len(lines) == 2
    assert all(LOG_LINE.match(line) for line in lines)

    assert " INFO app.main: Loaded recommendation model from " in lines[0]
    assert lines[0].endswith("(7 features)")
    assert " WARNING app.main: No recommendation model at " in lines[1]
    assert lines[1].endswith("ranking uses compatibility scores only")


def test_logging_does_not_expose_sensitive_information():
    user = profile("secret-user-id", 4321.5)

    body = {
        "user": user,
        "candidates": [
            profile("secret-valid-id", 1111.5),
            profile("secret-budget-id", 98765),
            profile("secret-pref-id", cleanliness="Spotless-secret"),
            {"id": "secret-partial-id", "budget": 3333.5}
        ],
        "history": [
            {"candidate": profile("secret-history-id", 2222.5), "actions": ["message"]},
            {"candidate": profile("secret-action-id"), "actions": ["secret-action"]}
        ],
        "friend_ids": ["secret-friend-id"],
        "pending_ids": ["secret-pending-id"],
        "rejected_ids": ["secret-rejected-id"]
    }

    with log_output() as output:
        with model_file(fitted_pipeline()) as path:
            with TestClient(create_app(path)) as client:
                assert client.post("/recommendations", json=body).status_code == 200

                invalid_user = {**body, "user": {**user, "budget": "secret-budget"}}

                assert client.post("/recommendations", json=invalid_user).status_code == 422

    text = output.getvalue()

    assert "Skipping invalid candidate at index 1 (budget: less_than_equal)" in text
    assert "Skipping invalid candidate at index 2 (preferences.cleanliness: literal_error)" in text
    assert "Skipping invalid candidate at index 3 (preferences: missing)" in text
    assert "Skipping invalid history item at index 1 (actions.0: literal_error)" in text

    secrets = [
        "secret", "4321", "1111", "98765", "2222", "3333",
        *PREFERENCES.values(), "message"
    ]

    for secret in secrets:
        assert secret not in text, secret

    assert json.dumps(body) not in text


if __name__ == "__main__":
    tests = [
        value for name, value in list(globals().items())
        if name.startswith("test_")
    ]

    for test in tests:
        test()
        print("ok", test.__name__)

    print(f"\nAll {len(tests)} API tests passed.")
