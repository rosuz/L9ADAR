from .distance import feature_differences
from .preprocessing import encode_profile


INTERACTION_WEIGHTS = {
    "view": 1,
    "save_roommate": 3,
    "message": 4,
    "friend_request": 5,
    "friend_accept": 5,
    "friend_reject": -5
}


def get_interaction_weight(action):
    return INTERACTION_WEIGHTS.get(action, 0)


def get_pair_features(user, candidate):
    return feature_differences(
        encode_profile(user),
        encode_profile(candidate)
    )


def aggregate_interactions(actions):
    unique_actions = set(actions)

    score = 0

    for action in unique_actions:
        score += get_interaction_weight(action)

    return score
