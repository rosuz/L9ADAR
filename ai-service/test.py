"""Recommendation engine tests.

Run from ai-service/:  python3 test.py
The functions are named test_* so pytest can collect them too.
"""
import math
import tempfile
from itertools import combinations
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from data.generate_dataset import (
    generate_labels,
    generate_pairs,
    generate_users,
)
from recommendation.dataset import (
    PAIR_FEATURES,
    prepare_training_data,
    split_dataset,
)
from recommendation.distance import feature_differences, weighted_distance
from recommendation.engine import WEIGHTS, compatibility_score, recommend
from recommendation.evaluation import (
    BETAS,
    compare_models,
    format_metric,
    logistic_scores,
    manhattan_scores,
    score_partition,
    select_beta,
    split_evaluation_data,
)
from recommendation.filters import filter_candidates
from recommendation.hybrid import hybrid_scores
from recommendation.interactions import (
    aggregate_interactions,
    get_interaction_weight,
    get_pair_features,
)
from recommendation.metrics import (
    evaluate_ranking,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
)
from recommendation.personalization import (
    build_behavior_vector,
    build_final_vector,
    calculate_alpha,
    count_positive_candidates,
    weighted_average_features,
)
from recommendation.model_store import MODEL_PATH, load_model, save_model
from recommendation.preprocessing import (
    PETS_INDEX,
    PROFILE_FEATURES,
    encode_preferences,
    encode_profile,
)
from recommendation.train import (
    BUDGET_INDEX,
    evaluate_model,
    fit_pipeline,
    train_model,
    validate_model,
)


REQUIRED_PREFERENCES = [
    "cleanliness",
    "sociability",
    "atmosphere",
    "smoking",
    "guests",
    "pets"
]

# Profiles use the backend shape: UUID-like string id, optional budget,
# and the LivingPreferences fields under "preferences".
USER = {
    "id": "user-1",
    "budget": 2000,
    "preferences": {
        "cleanliness": "Very tidy",
        "sociability": "I enjoy a mix of both",
        "atmosphere": "Quiet most of the time",
        "smoking": "Smoke-free home",
        "guests": "Occasional guests with a heads-up",
        "pets": "No pets"
    }
}

HAMZA = {
    "id": "user-2",
    "budget": 2000,
    "preferences": {
        "cleanliness": "Very tidy",
        "sociability": "I enjoy a mix of both",
        "atmosphere": "Quiet most of the time",
        "smoking": "Smoke-free home",
        "guests": "Occasional guests with a heads-up",
        "pets": "No pets"
    }
}

OMAR = {
    "id": "user-3",
    "budget": None,
    "preferences": {
        "cleanliness": "Mostly tidy",
        "sociability": "I like spending time together",
        "atmosphere": "Quiet during the week",
        "smoking": "Outside only",
        "guests": "Regular guests are fine",
        "pets": "I have a pet"
    }
}

KARIM = {
    "id": "user-4",
    "budget": 2000,
    "preferences": {
        "cleanliness": "Relaxed about tidiness",
        "sociability": "I enjoy a mix of both",
        "atmosphere": "A lively home is fine",
        "smoking": "Smoking is fine",
        "guests": "Occasional guests with a heads-up",
        "pets": "No pets"
    }
}

HISTORY = [
    {
        "candidate": HAMZA,
        "actions": ["save_roommate", "friend_request"]
    },
    {
        "candidate": OMAR,
        "actions": ["message"]
    }
]


def assert_raises(error, function, *args):
    try:
        function(*args)
    except error as raised:
        return str(raised)

    raise AssertionError(
        f"{function.__name__} did not raise {error.__name__}"
    )


PETS_MATRIX_CASES = [
    ("No pets", "No pets", 0),
    ("No pets", "Open to pets", 0),
    ("No pets", "I have a pet", 1),
    ("Open to pets", "No pets", 0),
    ("Open to pets", "Open to pets", 0),
    ("Open to pets", "I have a pet", 0),
    ("I have a pet", "No pets", 1),
    ("I have a pet", "Open to pets", 0),
    ("I have a pet", "I have a pet", 0)
]

DATASET_USERS = 30


def with_preference(profile, name, value):
    return {
        **profile,
        "preferences": {**profile["preferences"], name: value}
    }


def build_dataset(n_users=DATASET_USERS):
    users = generate_users(n_users)

    return users, generate_labels(generate_pairs(users))


def train_small_model():
    _, df = build_dataset()

    return train_model(df)


def save_and_reload(model, existing=None):
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "models" / "roommate_model.joblib"

        if existing is not None:
            save_model(existing, path)

        save_model(model, path)

        files = sorted(p.name for p in path.parent.iterdir())

        return load_model(path), files


def file_state(path):
    return path.stat().st_mtime_ns if path.exists() else None


def pair_keys(frame):
    return {
        frozenset(pair)
        for pair in zip(frame["user_id"], frame["candidate_id"])
    }


def validation_scores():
    _, df = build_dataset()
    _, fit_df, validation_df, _ = split_evaluation_data(df)

    manhattan, logistic = score_partition(
        fit_pipeline(fit_df),
        validation_df
    )

    return df, validation_df, manhattan, logistic


def test_encode_preferences():
    vector = encode_preferences(USER["preferences"])

    assert np.allclose(vector, [1.0, 0.5, 0.0, 0.0, 0.5, 0])


def test_categorical_encodings():
    expected = [
        ("cleanliness", "Relaxed about tidiness", 0.0),
        ("cleanliness", "Mostly tidy", 0.5),
        ("cleanliness", "Very tidy", 1.0),
        ("sociability", "I mostly keep to myself", 0.0),
        ("sociability", "I enjoy a mix of both", 0.5),
        ("sociability", "I like spending time together", 1.0),
        ("atmosphere", "Quiet most of the time", 0.0),
        ("atmosphere", "Quiet during the week", 0.5),
        ("atmosphere", "A lively home is fine", 1.0),
        ("smoking", "Smoke-free home", 0.0),
        ("smoking", "Outside only", 0.5),
        ("smoking", "Smoking is fine", 1.0),
        ("guests", "Rarely have guests", 0.0),
        ("guests", "Occasional guests with a heads-up", 0.5),
        ("guests", "Regular guests are fine", 1.0),
        ("pets", "No pets", 0),
        ("pets", "Open to pets", 1),
        ("pets", "I have a pet", 2)
    ]

    for name, label, value in expected:
        preferences = {**USER["preferences"], name: label}
        vector = encode_preferences(preferences)

        assert vector[PROFILE_FEATURES.index(name)] == value, label


def test_missing_and_invalid_preferences():
    for name in REQUIRED_PREFERENCES:
        missing = {
            key: value
            for key, value in USER["preferences"].items()
            if key != name
        }

        message = assert_raises(ValueError, encode_preferences, missing)
        assert name in message

        message = assert_raises(
            ValueError,
            encode_preferences,
            {**USER["preferences"], name: None}
        )
        assert name in message

        message = assert_raises(
            ValueError,
            encode_preferences,
            {**USER["preferences"], name: "Not an option"}
        )
        assert name in message and "Not an option" in message

    # The old boolean smoking value is no longer accepted.
    assert_raises(
        ValueError,
        encode_preferences,
        {**USER["preferences"], "smoking": False}
    )

    # A profile without preferences is rejected too.
    assert_raises(ValueError, encode_profile, {"id": "user-9"})
    assert_raises(ValueError, encode_profile, {**USER, "preferences": None})


def test_seven_dimensional_profile():
    assert PROFILE_FEATURES == REQUIRED_PREFERENCES + ["budget"]
    assert PETS_INDEX == 5

    vector = encode_profile(USER)

    assert vector.shape == (7,)
    assert np.allclose(vector, [1.0, 0.5, 0.0, 0.0, 0.5, 0, 0.4])

    assert np.allclose(
        encode_profile(OMAR),
        [0.5, 1.0, 0.5, 0.5, 1.0, 2, np.nan],
        equal_nan=True
    )


def test_missing_budget():
    assert np.isnan(encode_profile(OMAR)[-1])

    assert encode_profile({**USER, "budget": 0})[-1] == 0.0
    assert encode_profile({**USER, "budget": 5000})[-1] == 1.0

    for budget in [6000, -1, "2000", True]:
        message = assert_raises(
            ValueError,
            encode_profile,
            {**USER, "budget": budget}
        )
        assert "budget" in message

    differences = feature_differences(
        encode_profile(USER),
        encode_profile(OMAR)
    )

    assert np.isnan(differences[-1])


def test_weight_normalization():
    assert len(WEIGHTS) == len(PROFILE_FEATURES)
    assert math.isclose(WEIGHTS.sum(), 1.0)

    differences = np.array([0.5, 0.0, 0.5, 0.0, 0.0, 1.0, np.nan])

    distance = weighted_distance(differences, WEIGHTS)

    # Budget is missing, so the other six weights (sum 0.9) are
    # rescaled to sum to 1.
    assert math.isclose(
        distance,
        (0.20 * 0.5 + 0.15 * 0.5 + 0.10 * 1.0) / 0.90
    )

    assert_raises(
        ValueError,
        weighted_distance,
        np.full(7, np.nan),
        WEIGHTS
    )


def test_feature_differences():
    user_vector = encode_profile(USER)
    omar_vector = encode_profile(OMAR)

    differences = feature_differences(user_vector, omar_vector)

    # Pets: "No pets" vs "I have a pet" is incompatible (1), not |0 - 2|.
    assert np.allclose(
        differences,
        [0.5, 0.5, 0.5, 0.5, 0.5, 1.0, np.nan],
        equal_nan=True
    )

    assert np.allclose(
        feature_differences(omar_vector, user_vector),
        differences,
        equal_nan=True
    )


def test_pets_incompatibility_matrix():
    for user_pets, candidate_pets, incompatible in PETS_MATRIX_CASES:
        user = with_preference(USER, "pets", user_pets)
        candidate = with_preference(HAMZA, "pets", candidate_pets)

        differences = feature_differences(
            encode_profile(user),
            encode_profile(candidate)
        )

        assert differences[PETS_INDEX] == incompatible, (
            user_pets, candidate_pets
        )

        # Only pets differ, so incompatible pets cost exactly the
        # pets weight (10 points).
        assert compatibility_score(user, candidate) == 100 - 10 * incompatible


def test_compatibility_score():
    candidate = {
        "id": "user-5",
        "budget": 2200,
        "preferences": {
            **USER["preferences"],
            "cleanliness": "Mostly tidy"
        }
    }

    assert compatibility_score(USER, candidate) == 89.6

    candidate["budget"] = None

    assert compatibility_score(USER, candidate) == 88.89


def test_filter_candidates():
    # Neither user has a place: both are looking, and they are kept.
    user = {**USER, "city": "Rabat", "hasPlace": False}

    candidates = [
        {
            "id": f"user-{i}",
            "city": "Rabat",
            "hasPlace": False,
            "preferences": USER["preferences"]
        }
        for i in range(1, 7)
    ]

    # The backend filters by city, so another city is not excluded here.
    candidates[4]["city"] = "Casablanca"

    candidates.append({"id": "user-7", "preferences": None})
    candidates.append({"id": "user-8"})

    filtered = filter_candidates(
        user,
        candidates,
        friend_ids=["user-3"],
        pending_ids=["user-4"]
    )

    assert [c["id"] for c in filtered] == ["user-2", "user-5", "user-6"]


def test_interaction_weights():
    assert get_interaction_weight("friend_reject") == -5

    # Old V1 action names are no longer recognized.
    assert get_interaction_weight("interested") == 0
    assert get_interaction_weight("match_request") == 0

    actions = [
        "save_roommate",
        "message",
        "message",
        "friend_request"
    ]

    assert aggregate_interactions(actions) == 12

    # Repeated actions are counted once.
    assert aggregate_interactions(["view"] * 100 + ["message"]) == 5


def test_weighted_average_features():
    vectors = [
        [1.0, 0.5, 0.0, 0.0, 0.5, np.nan, 0.4],
        [0.5, 1.0, 0.5, 0.5, 1.0, np.nan, np.nan]
    ]

    average = weighted_average_features(vectors, [8, 4])

    assert np.allclose(
        average,
        [5 / 6, 2 / 3, 1 / 6, 1 / 6, 2 / 3, np.nan, 0.4],
        equal_nan=True
    )


def test_build_behavior_vector():
    assert np.allclose(
        build_behavior_vector(HISTORY),
        [5 / 6, 2 / 3, 1 / 6, 1 / 6, 2 / 3, np.nan, 0.4],
        equal_nan=True
    )

    rejected = [
        {"candidate": HAMZA, "actions": ["friend_reject"]}
    ]

    assert build_behavior_vector(rejected) is None
    assert build_behavior_vector([]) is None


def test_alpha_and_positive_candidates():
    assert calculate_alpha(0) == 0.0
    assert math.isclose(calculate_alpha(2), 2 / 7 * 0.7)

    assert count_positive_candidates(HISTORY) == 2

    history = [
        {"candidate": HAMZA, "actions": ["message"]},
        {"candidate": HAMZA, "actions": ["save_roommate"]},
        {"candidate": OMAR, "actions": ["friend_reject"]}
    ]

    assert count_positive_candidates(history) == 1


def test_build_final_vector():
    # Two positive candidates: alpha = 0.2.
    assert np.allclose(
        build_final_vector(USER, HISTORY),
        [0.96666667, 0.53333333, 0.03333333, 0.03333333, 0.53333333, 0, 0.4]
    )

    # A missing user budget stays missing after personalization.
    no_budget = build_final_vector({**USER, "budget": None}, HISTORY)

    assert np.isnan(no_budget[-1])
    assert not np.isnan(no_budget[:-1]).any()

    # Only negative interactions: the profile is used as is.
    rejected = [{"candidate": OMAR, "actions": ["friend_reject"]}]

    assert np.allclose(
        build_final_vector(USER, rejected),
        encode_profile(USER)
    )


def test_pet_category_preserved_in_personalization():
    history = [
        {
            "candidate": with_preference(HAMZA, "pets", "I have a pet"),
            "actions": ["friend_request"]
        },
        {
            "candidate": with_preference(OMAR, "pets", "Open to pets"),
            "actions": ["message"]
        }
    ]

    assert np.isnan(build_behavior_vector(history)[PETS_INDEX])

    for pets, pet_id in [
        ("No pets", 0),
        ("Open to pets", 1),
        ("I have a pet", 2)
    ]:
        user = with_preference(USER, "pets", pets)

        profile = encode_profile(user)
        final = build_final_vector(user, history)

        assert final[PETS_INDEX] == pet_id

        # The numeric preferences are still personalized.
        assert not np.allclose(final[:PETS_INDEX], profile[:PETS_INDEX])


def test_recommend_cold_start():
    assert np.allclose(
        build_final_vector(USER, []),
        encode_profile(USER)
    )

    assert recommend(USER, [OMAR, KARIM, HAMZA]) == [
        {"id": "user-2", "score": 100.0},
        {"id": "user-4", "score": 45.0},
        {"id": "user-3", "score": 44.44}
    ]


def test_recommend_personalized_ranking():
    # At cold start Karim (45.0) is above Omar (44.44). After the
    # user saves Hamza and messages Omar, Omar moves above Karim.
    assert recommend(USER, [OMAR, KARIM, HAMZA], history=HISTORY) == [
        {"id": "user-2", "score": 97.33},
        {"id": "user-3", "score": 47.41},
        {"id": "user-4", "score": 46.0}
    ]


def test_recommend_filtering():
    assert recommend(
        USER,
        [HAMZA, OMAR],
        friend_ids=[HAMZA["id"]],
        history=HISTORY
    ) == [{"id": "user-3", "score": 47.41}]

    assert recommend(
        USER,
        [HAMZA, OMAR],
        pending_ids=[OMAR["id"]]
    ) == [{"id": "user-2", "score": 100.0}]

    assert recommend(USER, [USER]) == []
    assert recommend(USER, []) == []


def test_pair_features_seven_dimensional():
    features = get_pair_features(USER, OMAR)

    assert features.shape == (7,)
    assert len(PAIR_FEATURES) == 7

    assert np.allclose(
        features,
        [0.5, 0.5, 0.5, 0.5, 0.5, 1.0, np.nan],
        equal_nan=True
    )


def test_pair_feature_order():
    assert PAIR_FEATURES == [f"{name}_diff" for name in PROFILE_FEATURES]

    changes = [
        ("cleanliness", "Mostly tidy"),
        ("sociability", "I like spending time together"),
        ("atmosphere", "A lively home is fine"),
        ("smoking", "Smoking is fine"),
        ("guests", "Rarely have guests"),
        ("pets", "I have a pet")
    ]

    # Changing one preference changes only its own column.
    for index, (name, value) in enumerate(changes):
        candidate = with_preference(HAMZA, name, value)
        features = get_pair_features(USER, candidate)

        assert list(np.flatnonzero(features)) == [index], name

    features = get_pair_features(USER, {**HAMZA, "budget": 3000})

    assert list(np.flatnonzero(features)) == [6]
    assert math.isclose(features[6], 0.2)


def test_pair_symmetry():
    profiles = [USER, HAMZA, OMAR, KARIM]

    for a in profiles:
        for b in profiles:
            assert np.allclose(
                get_pair_features(a, b),
                get_pair_features(b, a),
                equal_nan=True
            )

    _, df = build_dataset()

    reversed_df = df.rename(columns={
        "user_id": "candidate_id",
        "candidate_id": "user_id"
    })

    merged = df.merge(
        reversed_df,
        on=["user_id", "candidate_id"],
        suffixes=("", "_reversed")
    )

    assert len(merged) == len(df)

    for column in PAIR_FEATURES:
        assert np.allclose(
            merged[column],
            merged[f"{column}_reversed"],
            equal_nan=True
        )


def test_pair_features_pets_matrix():
    for user_pets, candidate_pets, incompatible in PETS_MATRIX_CASES:
        features = get_pair_features(
            with_preference(USER, "pets", user_pets),
            with_preference(HAMZA, "pets", candidate_pets)
        )

        assert features[PETS_INDEX] == incompatible, (
            user_pets, candidate_pets
        )

    _, df = build_dataset()

    assert set(df["pets_diff"]) == {0.0, 1.0}


def test_pair_features_missing_budget():
    assert np.isnan(get_pair_features(USER, OMAR)[-1])
    assert np.isnan(get_pair_features(OMAR, USER)[-1])
    assert not np.isnan(get_pair_features(USER, OMAR)[:-1]).any()

    users = generate_users(DATASET_USERS)
    pairs = generate_pairs(users)
    df = generate_labels(pairs)

    n = len(users)
    missing = sum(user["budget"] is None for user in users)

    assert missing > 0

    # The budget difference is missing when either user has no budget.
    expected = n * (n - 1) - (n - missing) * (n - missing - 1)

    assert pairs["budget_diff"].isna().sum() == expected
    assert df["budget_diff"].isna().sum() == expected

    assert df.drop(columns="budget_diff").notna().all().all()


def test_generated_users():
    users = generate_users()

    assert len(users) == 100
    assert users[0]["id"] == "user-1"

    for user in users:
        assert list(user["preferences"]) == REQUIRED_PREFERENCES
        assert encode_profile(user).shape == (7,)

        budget = user["budget"]

        assert budget is None or 1000 <= budget <= 5000

    missing = sum(user["budget"] is None for user in users)

    assert 5 <= missing <= 15


def test_dataset_reproducibility():
    users_a, df_a = build_dataset()
    users_b, df_b = build_dataset()

    assert users_a == users_b
    pd.testing.assert_frame_equal(df_a, df_b)

    assert generate_users(DATASET_USERS, seed=7) != users_a


def test_dataset_pairs():
    users, df = build_dataset()

    n = len(users)

    assert len(df) == n * (n - 1)
    assert not (df["user_id"] == df["candidate_id"]).any()
    assert not df.duplicated(["user_id", "candidate_id"]).any()

    assert list(df.columns) == [
        "user_id",
        "candidate_id",
        *PAIR_FEATURES,
        "label"
    ]


def test_dataset_binary_labels():
    _, df = build_dataset()

    assert set(df["label"]) == {0, 1}


def test_no_reversed_pair_leakage():
    _, df = build_dataset()

    train_df, test_df = split_dataset(df)

    assert len(train_df) + len(test_df) == len(df)
    assert len(test_df) > 0
    assert pair_keys(train_df).isdisjoint(pair_keys(test_df))


def test_dataset_differences_between_0_and_1():
    _, df = build_dataset()

    values = df[PAIR_FEATURES].to_numpy()
    valid = values[~np.isnan(values)]

    assert ((valid >= 0) & (valid <= 1)).all()


def test_train_model_seven_features():
    _, df = build_dataset()
    _, test_df = split_dataset(df)

    model, X_test, y_test = train_model(df)

    assert model.n_features_in_ == 7
    assert X_test.shape == (len(test_df), 7)
    assert len(y_test) == len(test_df)


def test_train_model_with_missing_budgets():
    _, df = build_dataset()
    train_df, _ = split_dataset(df)

    X_train, _ = prepare_training_data(train_df)

    # Only the budget column has missing values.
    assert np.isnan(X_train[:, BUDGET_INDEX]).any()
    assert not np.isnan(np.delete(X_train, BUDGET_INDEX, axis=1)).any()

    model, X_test, _ = train_model(df)

    assert np.isnan(X_test[:, BUDGET_INDEX]).any()
    assert np.isfinite(model.predict_proba(X_test)).all()


def test_pipeline_structure():
    model, _, _ = train_small_model()

    assert isinstance(model, Pipeline)
    assert list(model.named_steps) == ["imputer", "classifier"]

    imputer = model.named_steps["imputer"]
    classifier = model.named_steps["classifier"]

    assert isinstance(imputer, SimpleImputer)
    assert imputer.strategy == "median"

    assert isinstance(classifier, LogisticRegression)
    assert classifier.max_iter == 1000
    assert classifier.random_state == 42


def test_imputer_fitted_on_training_data_only():
    _, df = build_dataset()
    train_df, test_df = split_dataset(df)

    # Extreme budgets in the test rows must not move the learned median.
    df.loc[test_df.index, "budget_diff"] = 0.99

    model, _, _ = train_model(df)

    median = model.named_steps["imputer"].statistics_[BUDGET_INDEX]

    assert math.isclose(median, np.nanmedian(train_df["budget_diff"]))
    assert not math.isclose(median, np.nanmedian(df["budget_diff"]))


def test_prediction_with_missing_budget():
    model, X_test, _ = train_small_model()

    row = X_test[:1].copy()
    row[0, BUDGET_INDEX] = np.nan

    imputed = row.copy()
    imputed[0, BUDGET_INDEX] = (
        model.named_steps["imputer"].statistics_[BUDGET_INDEX]
    )

    assert np.allclose(
        model.predict_proba(row),
        model.predict_proba(imputed)
    )


def test_prediction_probabilities():
    model, X_test, _ = train_small_model()

    probabilities = model.predict_proba(X_test)

    assert np.isfinite(probabilities).all()
    assert ((probabilities >= 0) & (probabilities <= 1)).all()
    assert np.allclose(probabilities.sum(axis=1), 1.0)


def test_coefficient_dimensions():
    model, _, _ = train_small_model()

    classifier = model.named_steps["classifier"]

    assert classifier.coef_.shape == (1, len(PAIR_FEATURES))
    assert classifier.intercept_.shape == (1,)

    assert model.named_steps["imputer"].statistics_.shape == (
        len(PAIR_FEATURES),
    )


def test_evaluate_model():
    model, X_test, y_test = train_small_model()

    metrics = evaluate_model(model, X_test, y_test)

    assert metrics["confusion_matrix"].shape == (2, 2)
    assert metrics["confusion_matrix"].sum() == len(y_test)

    for name in [
        "accuracy",
        "precision",
        "recall",
        "f1",
        "roc_auc",
        "majority_baseline_accuracy"
    ]:
        assert 0 <= metrics[name] <= 1, name

    assert math.isclose(
        metrics["majority_baseline_accuracy"],
        max(y_test.mean(), 1 - y_test.mean())
    )


def test_validate_model():
    model, X_test, _ = train_small_model()

    assert np.array_equal(
        validate_model(model, X_test),
        model.predict_proba(X_test)[:, 1]
    )

    # A model in the old four-feature format is rejected.
    old_model = LogisticRegression().fit(
        np.array([[0, 0, 0, 0], [1, 1, 1, 1]]),
        np.array([0, 1])
    )

    message = assert_raises(ValueError, validate_model, old_model, X_test)

    assert "4 features" in message


def test_model_save_and_load():
    model, _, _ = train_small_model()

    real_model = file_state(MODEL_PATH)

    old_model = LogisticRegression().fit(
        np.array([[0, 0, 0, 0], [1, 1, 1, 1]]),
        np.array([0, 1])
    )

    loaded, files = save_and_reload(model, existing=old_model)

    # The old model is replaced and no temporary file is left.
    assert files == ["roommate_model.joblib"]

    assert isinstance(loaded, Pipeline)
    assert list(loaded.named_steps) == ["imputer", "classifier"]
    assert loaded.n_features_in_ == 7

    with tempfile.TemporaryDirectory() as directory:
        assert load_model(Path(directory) / "missing.joblib") is None

    assert file_state(MODEL_PATH) == real_model


def test_identical_predictions_after_loading():
    model, X_test, _ = train_small_model()

    loaded, _ = save_and_reload(model)

    assert np.array_equal(
        loaded.predict_proba(X_test),
        model.predict_proba(X_test)
    )

    # Also with every budget missing.
    X_missing_budget = X_test.copy()
    X_missing_budget[:, BUDGET_INDEX] = np.nan

    assert np.array_equal(
        loaded.predict_proba(X_missing_budget),
        model.predict_proba(X_missing_budget)
    )


def test_hybrid_scores():
    compatibility = np.array([0.97, 0.87, 0.50])
    ml = np.array([0.75, 0.90, 0.20])

    assert np.allclose(hybrid_scores(compatibility), compatibility)
    assert np.allclose(hybrid_scores(compatibility, ml), [0.904, 0.879, 0.41])
    assert np.allclose(hybrid_scores(compatibility, ml, beta=1), ml)

    # No model, or beta = 0, falls back to compatibility only.
    assert np.allclose(hybrid_scores(compatibility, None, 0.3), compatibility)
    assert np.allclose(hybrid_scores(compatibility, ml, beta=0), compatibility)

    assert_raises(ValueError, hybrid_scores, compatibility, ml, 1.5)


def test_ranking_metrics():
    labels = [1, 0, 1, 1, 0, 1]

    assert math.isclose(precision_at_k(labels, 3), 2 / 3)
    assert recall_at_k(labels, 6) == 1.0
    assert ndcg_at_k([1, 1, 0], 3) == 1.0

    df = pd.DataFrame({
        "user_id": [1, 1, 1, 2, 2, 2],
        "candidate_id": [3, 4, 5, 3, 4, 5],
        "score": [90, 60, 80, 95, 85, 70],
        "label": [1, 0, 1, 0, 1, 1]
    })

    results = evaluate_ranking(df, k=2)

    assert results["evaluated_users"] == 2
    assert math.isclose(results["precision"], 0.75)
    assert math.isclose(results["recall"], 0.75)
    assert math.isclose(
        results["ndcg"],
        (1 + (1 / np.log2(3)) / (1 + 1 / np.log2(3))) / 2
    )


def test_manhattan_seven_features():
    X = np.array([
        get_pair_features(USER, HAMZA),
        get_pair_features(USER, KARIM),
        np.zeros(7),
        np.ones(7),
        [0, 0, 0, 0, 0, 1, 0]
    ])

    scores = manhattan_scores(X)

    # Same score as the engine, on a 0-1 scale.
    assert np.allclose(scores[:2] * 100, [100.0, 45.0])
    assert np.allclose(
        scores[:2] * 100,
        [compatibility_score(USER, HAMZA), compatibility_score(USER, KARIM)]
    )

    # pets_diff is already the matrix value: 1 costs exactly its weight.
    assert np.allclose(scores[2:], [1.0, 0.0, 1 - WEIGHTS[PETS_INDEX]])
    assert ((scores >= 0) & (scores <= 1)).all()


def test_manhattan_missing_budget_renormalization():
    row = np.array([[1, 0, 0, 0, 0, 0, np.nan]])

    # Without budget the remaining weights sum to 0.90.
    assert np.allclose(manhattan_scores(row), [1 - 0.20 / 0.90])

    omar = np.array([get_pair_features(USER, OMAR)])
    score = manhattan_scores(omar)[0] * 100

    assert math.isclose(score, compatibility_score(USER, OMAR), abs_tol=0.005)

    worst = np.array([[1, 1, 1, 1, 1, 1, np.nan]])

    assert manhattan_scores(worst)[0] == 0.0


def test_logistic_probability_output():
    model, X_test, _ = train_small_model()

    X_missing_budget = X_test.copy()
    X_missing_budget[:, BUDGET_INDEX] = np.nan

    for X in (X_test, X_missing_budget):
        scores = logistic_scores(model, X)

        assert scores.shape == (len(X),)
        assert np.array_equal(scores, model.predict_proba(X)[:, 1])
        assert np.isfinite(scores).all()
        assert ((scores >= 0) & (scores <= 1)).all()

    # Scoring does not impute the evaluation data in place.
    assert np.isnan(X_test[:, BUDGET_INDEX]).any()


def test_hybrid_beta_zero_equals_manhattan():
    df, validation_df, manhattan, logistic = validation_scores()

    assert np.array_equal(hybrid_scores(manhattan, logistic, 0.0), manhattan)

    _, validation_results, _ = compare_models(df)

    assert validation_results[0.0] == evaluate_ranking(
        validation_df.assign(score=manhattan), 5
    )


def test_hybrid_beta_one_equals_logistic():
    df, validation_df, manhattan, logistic = validation_scores()

    assert np.array_equal(hybrid_scores(manhattan, logistic, 1.0), logistic)

    # Also checks the validation model is fitted on the fit part only.
    _, validation_results, _ = compare_models(df)

    assert validation_results[1.0] == evaluate_ranking(
        validation_df.assign(score=logistic), 5
    )


def test_hybrid_scores_within_bounds():
    _, _, manhattan, logistic = validation_scores()

    for beta in BETAS:
        scores = hybrid_scores(manhattan, logistic, beta)

        assert np.isfinite(scores).all()
        assert ((scores >= 0) & (scores <= 1)).all()


def test_evaluation_metric_calculations():
    df = pd.DataFrame({
        "user_id": [1, 1, 1, 2, 2, 3, 3, 3],
        "candidate_id": [5, 3, 4, 1, 3, 9, 8, 7],
        "score": [0.5, 0.5, 0.5, 0.9, 0.1, 0.8, 0.6, 0.6],
        "label": [0, 1, 0, 0, 0, 0, 0, 1]
    })

    results = evaluate_ranking(df, k=2)

    # User 1 ranks 3, 4, 5 and user 3 ranks 9, 7, 8: ties go to
    # the smaller candidate id. User 2 has no relevant candidate.
    assert results["evaluated_users"] == 2
    assert results["skipped_users"] == 1
    assert math.isclose(results["precision"], 0.5)
    assert math.isclose(results["recall"], 1.0)
    assert math.isclose(results["ndcg"], (1 + 1 / np.log2(3)) / 2)

    shuffled = df.sample(frac=1, random_state=0)

    assert evaluate_ranking(shuffled, k=2) == results


def test_reversed_pairs_isolated_across_splits():
    _, df = build_dataset()
    _, fit_df, validation_df, test_df = split_evaluation_data(df)

    partitions = (fit_df, validation_df, test_df)

    for first, second in combinations(partitions, 2):
        assert pair_keys(first).isdisjoint(pair_keys(second))

    for partition in partitions:
        directed = set(zip(partition["user_id"], partition["candidate_id"]))

        assert all((c, u) in directed for u, c in directed)


def test_validation_and_test_separation():
    _, df = build_dataset()
    train_df, fit_df, validation_df, test_df = split_evaluation_data(df)

    expected_train, expected_test = split_dataset(df)

    # The 80/20 split is unchanged; validation comes out of the 80%.
    assert train_df.index.equals(expected_train.index)
    assert test_df.index.equals(expected_test.index)

    assert len(fit_df) > 0 and len(validation_df) > 0
    assert set(fit_df.index).isdisjoint(validation_df.index)
    assert set(fit_df.index) | set(validation_df.index) == set(train_df.index)
    assert set(train_df.index).isdisjoint(test_df.index)


def test_beta_selection_uses_validation_only():
    _, df = build_dataset()
    _, _, _, test_df = split_evaluation_data(df)

    beta, validation_results, test_results = compare_models(df)

    assert list(validation_results) == list(BETAS)

    best = max(result["ndcg"] for result in validation_results.values())

    assert beta == min(
        b for b, result in validation_results.items()
        if result["ndcg"] == best
    )

    # Flipping every test label changes the test metrics,
    # but must not change what validation selected.
    flipped = df.copy()
    flipped.loc[test_df.index, "label"] = 1 - df.loc[test_df.index, "label"]

    flipped_beta, flipped_validation, flipped_test = compare_models(flipped)

    assert flipped_beta == beta
    assert flipped_validation == validation_results
    assert flipped_test != test_results

    # Both methods rank the same way, so every beta ties:
    # the smallest beta is kept.
    tied = pd.DataFrame({
        "user_id": [1, 1, 1],
        "candidate_id": [1, 2, 3],
        "label": [1, 0, 0]
    })

    tied_beta, _ = select_beta(
        tied,
        np.array([0.9, 0.5, 0.1]),
        np.array([0.8, 0.4, 0.2])
    )

    assert tied_beta == 0.0


def test_deterministic_evaluation():
    _, df = build_dataset()

    before = file_state(MODEL_PATH)

    first = compare_models(df)
    second = compare_models(df)

    assert first == second

    # All three methods rank the same test candidates.
    _, _, test_results = first
    counts = {
        (result["evaluated_users"], result["skipped_users"])
        for result in test_results.values()
    }

    assert len(test_results) == 3
    assert len(counts) == 1

    # Evaluation never touches the production model.
    assert file_state(MODEL_PATH) == before


def test_empty_evaluation_handling():
    empty = pd.DataFrame(
        columns=["user_id", "candidate_id", "score", "label"]
    )

    results = evaluate_ranking(empty)

    assert results["evaluated_users"] == 0
    assert results["skipped_users"] == 0
    assert all(
        math.isnan(results[metric])
        for metric in ("precision", "recall", "ndcg")
    )
    assert format_metric(results["ndcg"]) == "n/a"

    negatives = pd.DataFrame({
        "user_id": [1, 1, 2],
        "candidate_id": [2, 3, 1],
        "label": [0, 0, 0]
    })

    scores = np.array([0.9, 0.1, 0.5])

    results = evaluate_ranking(negatives.assign(score=scores))

    assert results["evaluated_users"] == 0
    assert results["skipped_users"] == 2

    message = assert_raises(ValueError, select_beta, negatives, scores, scores)

    assert "validation" in message


if __name__ == "__main__":
    tests = [
        value for name, value in list(globals().items())
        if name.startswith("test_")
    ]

    for test in tests:
        test()
        print("ok", test.__name__)

    print(f"\nAll {len(tests)} recommendation tests passed.")
