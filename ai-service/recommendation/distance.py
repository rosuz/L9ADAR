import numpy as np

from .preprocessing import PETS_INDEX


# 0 = No pets, 1 = Open to pets, 2 = I have a pet.
PETS_INCOMPATIBILITY = np.array([
    [0, 0, 1],
    [0, 0, 0],
    [1, 0, 0]
])


def feature_differences(user_vector, candidate_vector):
    differences = np.abs(
        user_vector - candidate_vector
    )

    differences[PETS_INDEX] = PETS_INCOMPATIBILITY[
        int(user_vector[PETS_INDEX]),
        int(candidate_vector[PETS_INDEX])
    ]

    return differences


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
