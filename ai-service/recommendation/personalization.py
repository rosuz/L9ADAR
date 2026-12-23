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

    return weighted_average_features(vectors, weights)


def build_final_vector(user, history):
    profile = encode_profile(user)
    behavior = build_behavior_vector(history)

    if behavior is None:
        return profile

    n = count_positive_candidates(history)
    alpha = calculate_alpha(n)

    final_vector = profile.copy()

    for i in range(len(profile)):
        if np.isnan(profile[i]) or np.isnan(behavior[i]):
            continue

        final_vector[i] = (1 - alpha) * profile[i] + alpha * behavior[i]

    return final_vector


def calculate_alpha(n, k=5, max_alpha=0.7):
    return (n / (n + k)) * max_alpha


def count_positive_candidates(history):
    candidate_ids = set()

    for item in history:
        actions = item["actions"]
        if aggregate_interactions(actions) > 0:
            candidate_ids.add(item["candidate"]["id"])

    return len(candidate_ids)


def weighted_average_features(vectors, weights):
    if len(vectors) != len(weights):
        raise ValueError("Each vector needs a weight")

    vectors = np.array(vectors, dtype=float)
    weights = np.array(weights, dtype=float)
    result = []

    for i in range(vectors.shape[1]):
        values = []
        valid_weights = []

        for vector, weight in zip(vectors, weights):
            if np.isnan(vector[i]):
                continue

            values.append(vector[i])
            valid_weights.append(weight)

        if not values:
            result.append(np.nan)
            continue

        average = np.average(values, weights=valid_weights)
        result.append(average)

    return np.array(result)
