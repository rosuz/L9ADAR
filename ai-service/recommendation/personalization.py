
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
