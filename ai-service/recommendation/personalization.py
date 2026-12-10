
import numpy as np

from .preprocessing import FEATURES, normalize
from .interactions import aggregate_interactions


def build_behavior_vector(history):
    profiles = []
    weights = []

    for interaction in history:
        candidate = interaction["candidate"]
        actions = interaction["actions"]

        weight = aggregate_interactions(actions)

        if weight <= 0:
            continue

        vector = np.array([candidate[f] for f in FEATURES])

        profiles.append(normalize(vector))
        weights.append(weight)

    if not profiles:
        return None

    return np.average(
        np.array(profiles),
        axis=0,
        weights=np.array(weights)
    )

def build_final_vector(user, history, alpha=None):
    profile_vector = np.array([user[f] for f in FEATURES])
    profile_vector = normalize(profile_vector)

    behavior_vector = build_behavior_vector(history)

    if behavior_vector is None:
        return profile_vector

    if alpha is None:
        n = count_positive_candidates(history)
        alpha = calculate_alpha(n)

    return (
        (1 - alpha) * profile_vector
        + alpha * behavior_vector
    )

def calculate_alpha(n, k=5, max_alpha=0.7):
    return (n / (n + k)) * max_alpha

def count_positive_candidates(history):
    candidate_ids = set()

    for interaction in history:
        weight = aggregate_interactions(
            interaction["actions"]
        )

        if weight > 0:
            candidate_ids.add(
                interaction["candidate"]["user_id"]
            )

    return len(candidate_ids)