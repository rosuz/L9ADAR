import numpy as np

from .distance import feature_differences, weighted_distance
from .filters import filter_candidates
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

    return round(float((1 - distance) * 100), 2)


def compatibility_score(user, candidate):
    return _score(
        encode_profile(user),
        encode_profile(candidate)
    )


def recommend(
    user,
    candidates,
    friend_ids=(),
    pending_ids=(),
    history=()
):
    candidates = filter_candidates(
        user,
        candidates,
        friend_ids=friend_ids,
        pending_ids=pending_ids
    )

    if not candidates:
        return []

    user_vector = build_final_vector(
        user,
        history
    )

    results = []

    for candidate in candidates:
        results.append({
            "id": candidate["id"],
            "score": _score(
                user_vector,
                encode_profile(candidate)
            )
        })

    return sorted(
        results,
        key=lambda candidate: candidate["score"],
        reverse=True
    )
