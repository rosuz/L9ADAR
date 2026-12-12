import numpy as np

from .preprocessing import FEATURES, normalize


INTERACTION_WEIGHTS = {
    "view": 1,
    "interested": 4,
    "message": 4,
    "match_request": 5,
    "match_accept": 5,
    "match_reject": -5
}


def get_interaction_weight(action):
    return INTERACTION_WEIGHTS.get(action, 0)


def get_pair_features(user, candidate):
    user_vector = np.array([user[f] for f in FEATURES])
    candidate_vector = np.array([candidate[f] for f in FEATURES])

    user_vector = normalize(user_vector)
    candidate_vector = normalize(candidate_vector)

    return np.abs(user_vector - candidate_vector)

def aggregate_interactions(actions):
    unique_actions = set(actions)

    score = 0

    for action in unique_actions:
        score += get_interaction_weight(action)

    return score
