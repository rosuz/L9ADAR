import numpy as np

from .distance import feature_differences, weighted_distance
from .filters import filter_candidates
from .hybrid import DEFAULT_BETA, hybrid_scores, validate_beta
from .personalization import build_final_vector
from .preprocessing import encode_profile


WEIGHTS = np.array([
    0.20,  # Cleanliness
    0.15,  # Sociability
    0.15,  # Atmosphere
    0.20,  # Smoking
    0.10,  # Guests
    0.10,  # Pets
    0.10   # Budget
])


def _score(user_vector, candidate_vector):
    differences = feature_differences(
        user_vector,
        candidate_vector
    )

    distance = weighted_distance(
        differences,
        WEIGHTS
    )

    return float(np.clip(1 - distance, 0, 1))


def compatibility_score(user, candidate):
    score = _score(
        encode_profile(user),
        encode_profile(candidate)
    )

    return round(score * 100, 2)


def _ml_scores(model, user, candidate_vectors):
    profile = encode_profile(user)

    X = np.array([
        feature_differences(profile, vector)
        for vector in candidate_vectors
    ])

    return model.predict_proba(X)[:, 1]


def recommend(
    user,
    candidates,
    friend_ids=(),
    pending_ids=(),
    history=(),
    model=None,
    beta=DEFAULT_BETA,
    rejected_ids=()
):
    validate_beta(beta)

    candidates = filter_candidates(
        user,
        candidates,
        friend_ids=friend_ids,
        pending_ids=pending_ids,
        rejected_ids=rejected_ids
    )

    if not candidates:
        return []

    candidate_vectors = [
        encode_profile(candidate)
        for candidate in candidates
    ]

    user_vector = build_final_vector(
        user,
        history
    )

    compatibility = np.array([
        _score(user_vector, vector)
        for vector in candidate_vectors
    ])

    ml = None

    if model is not None and beta > 0:
        ml = _ml_scores(model, user, candidate_vectors)

    scores = hybrid_scores(compatibility, ml, beta)

    ranked = sorted(
        zip(candidates, scores),
        key=lambda pair: (-pair[1], pair[0]["id"])
    )

    return [
        {
            "id": candidate["id"],
            "score": round(float(score) * 100, 2)
        }
        for candidate, score in ranked
    ]
