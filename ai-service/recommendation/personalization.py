import numpy as np

from .interactions import aggregate_interactions
from .preprocessing import PETS_INDEX, encode_profile


def build_behavior_vector(history):
    vectors = []
    weights = []

    for item in history:
        candidate = item["candidate"]
        actions = item["actions"]

        weight = aggregate_interactions(actions)

        if weight <= 0:
            continue

        vector = encode_profile(candidate)

        vector[PETS_INDEX] = np.nan

        vectors.append(vector)
        weights.append(weight)

    if not vectors:
        return None

    return weighted_average_features(
        vectors,
        weights
    )


def build_final_vector(user, history):
    profile = encode_profile(user)

    behavior = build_behavior_vector(history)

    if behavior is None:
        return profile

    n = count_positive_candidates(history)
    alpha = calculate_alpha(n)

    final_vector = profile.copy()

    mask = (
        ~np.isnan(profile)
        & ~np.isnan(behavior)
    )

    final_vector[mask] = (
        (1 - alpha) * profile[mask]
        + alpha * behavior[mask]
    )

    return final_vector


def calculate_alpha(n, k=5, max_alpha=0.7):
    return (n / (n + k)) * max_alpha


def count_positive_candidates(history):
    return len({
        item["candidate"]["id"]
        for item in history
        if aggregate_interactions(item["actions"]) > 0
    })


def weighted_average_features(vectors, weights):
    vectors = np.array(vectors, dtype=float)
    weights = np.array(weights, dtype=float)

    result = []

    for i in range(vectors.shape[1]):
        column = vectors[:, i]

        mask = ~np.isnan(column)

        if not np.any(mask):
            result.append(np.nan)
            continue

        average = np.average(
            column[mask],
            weights=weights[mask]
        )

        result.append(average)

    return np.array(result)
