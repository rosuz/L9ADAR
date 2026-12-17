import numbers
import numpy as np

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

SMOKING_ENCODING = {
    "Smoke-free home": 0.0,
    "Outside only": 0.5,
    "Smoking is fine": 1.0
}

GUESTS_ENCODING = {
    "Rarely have guests": 0.0,
    "Occasional guests with a heads-up": 0.5,
    "Regular guests are fine": 1.0
}

PETS_ENCODING = {
    "No pets": 0,
    "Open to pets": 1,
    "I have a pet": 2
}

PREFERENCE_ENCODINGS = {
    "cleanliness": CLEANLINESS_ENCODING,
    "sociability": SOCIABILITY_ENCODING,
    "atmosphere": ATMOSPHERE_ENCODING,
    "smoking": SMOKING_ENCODING,
    "guests": GUESTS_ENCODING,
    "pets": PETS_ENCODING
}

PROFILE_FEATURES = [*PREFERENCE_ENCODINGS, "budget"]

PETS_INDEX = PROFILE_FEATURES.index("pets")

MAX_BUDGET = 5000.0


def encode_preferences(preferences):
    if not isinstance(preferences, dict):
        raise ValueError(
            "Missing living preferences: expected "
            + ", ".join(PREFERENCE_ENCODINGS)
        )

    encoded = []

    for name, encoding in PREFERENCE_ENCODINGS.items():
        value = preferences.get(name)

        if value is None:
            raise ValueError(f"Missing required preference: {name}")

        if not isinstance(value, str) or value not in encoding:
            raise ValueError(
                f"Invalid {name} preference: {value!r}. "
                f"Expected one of: {', '.join(encoding)}"
            )

        encoded.append(encoding[value])

    return np.array(encoded, dtype=float)


def encode_profile(user):
    preferences = encode_preferences(
        user.get("preferences")
    )

    budget = user.get("budget")

    if budget is None:
        normalized_budget = np.nan
    else:
        if (
            isinstance(budget, bool)
            or not isinstance(budget, numbers.Real)
            or not 0 <= budget <= MAX_BUDGET
        ):
            raise ValueError(
                f"Invalid budget: {budget!r}. "
                f"Expected a number between 0 and {MAX_BUDGET:g}"
            )

        normalized_budget = budget / MAX_BUDGET

    return np.append(preferences, normalized_budget)