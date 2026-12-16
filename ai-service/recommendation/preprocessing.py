import numpy as np

# Legacy numeric features (1-5 scores, 0/1 smoking, raw budget).
# Only the synthetic training pipeline uses them, through
# interactions.get_pair_features(). The engine uses encode_profile().
FEATURES = [
    "cleanliness",
    "sociability",
    "smoking",
    "budget"
]

MIN_VALUES = np.array([1, 1, 0, 0])
MAX_VALUES = np.array([5, 5, 1, 5000])


def normalize(features):
    return (features - MIN_VALUES) / (MAX_VALUES - MIN_VALUES)

CLEANLINESS_ENCODING = {
    "Relaxed about tidiness": 0.0,
    "Mostly tidy": 0.5,
    "Very tidy": 1.0
}

SOCIABILITY_ENCODING = {
    "I mostly keep to myself": 0.0,
    "I enjoy a mix of both": 0.5,
    "I like spending time together": 1.0
}

ATMOSPHERE_ENCODING = {
    "Quiet most of the time": 0.0,
    "Quiet during the week": 0.5,
    "A lively home is fine": 1.0
}

def encode_preferences(preferences):
    return np.array([
        CLEANLINESS_ENCODING[preferences["cleanliness"]],
        SOCIABILITY_ENCODING[preferences["sociability"]],
        ATMOSPHERE_ENCODING[preferences["atmosphere"]],
        int(preferences["smoking"])
    ], dtype=float)

MAX_BUDGET = 5000.0


def encode_profile(user):
    preferences = encode_preferences(
        user["preferences"]
    )

    budget = user.get("budget")

    if budget is None:
        normalized_budget = np.nan
    else:
        if not 0 <= budget <= MAX_BUDGET:
            raise ValueError("Invalid budget")

        normalized_budget = budget / MAX_BUDGET

    return np.append(preferences, normalized_budget)