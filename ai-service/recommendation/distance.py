import numpy as np


def weighted_distance(differences, weights):
    valid_mask = ~np.isnan(differences)

    valid_differences = differences[valid_mask]
    valid_weights = weights[valid_mask]

    total_weight = np.sum(valid_weights)

    if total_weight == 0:
        raise ValueError("No valid weighted features")

    normalized_weights = valid_weights / total_weight

    return np.sum(
        valid_differences * normalized_weights
    )