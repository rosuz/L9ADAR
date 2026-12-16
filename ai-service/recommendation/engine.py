import numpy as np

from .distance import weighted_distance
from .filters import filter_candidates
from .personalization import build_final_vector
from .preprocessing import encode_profile


WEIGHTS = np.array([
    0.25,  # Cleanliness
    0.20,  # Sociability
    0.20,  # Atmosphere
    0.20,  # Smoking
    0.15   # Budget
])


def _score(user_vector, candidate_vector):
    differences = np.abs(
        user_vector - candidate_vector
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
