import numpy as np
import pandas as pd

from recommendation.dataset import PAIR_FEATURES
from recommendation.interactions import get_pair_features
from recommendation.preprocessing import PREFERENCE_ENCODINGS


SEED = 42

MIN_BUDGET = 1000
MAX_BUDGET = 5000
MISSING_BUDGET_RATE = 0.10

# Simulation assumptions, in PAIR_FEATURES order. Each difference lowers
# the probability that a pair is compatible.
LABEL_COEFFICIENTS = np.array([2.5, 0.8, 1.2, 3.0, 1.0, 2.5, 1.5])
LABEL_INTERCEPT = 3.5

# Used for labeling only: the expected budget difference between two
# random users (0.8 / 3).
MISSING_BUDGET_DIFF = 0.267


def generate_users(n_users=100, seed=SEED):
    rng = np.random.default_rng(seed)

    users = []

    for i in range(1, n_users + 1):
        preferences = {}

        for name, encoding in PREFERENCE_ENCODINGS.items():
            options = list(encoding)
            preferences[name] = options[rng.integers(len(options))]

        budget = None

        if rng.random() >= MISSING_BUDGET_RATE:
            budget = int(rng.integers(MIN_BUDGET, MAX_BUDGET + 1))

        users.append({
            "id": f"user-{i}",
            "budget": budget,
            "preferences": preferences
        })

    return users


def generate_pairs(users):
    pairs = []

    for user in users:
        for candidate in users:

            if user["id"] == candidate["id"]:
                continue

            features = get_pair_features(user, candidate)

            pair = {
                "user_id": user["id"],
                "candidate_id": candidate["id"]
            }

            for name, value in zip(PAIR_FEATURES, features):
                pair[name] = value

            pairs.append(pair)

    return pd.DataFrame(pairs)


def generate_labels(df, seed=SEED):
    rng = np.random.default_rng(seed)

    features = df[PAIR_FEATURES].astype(float)
    features["budget_diff"] = np.nan_to_num(
        features["budget_diff"], nan=MISSING_BUDGET_DIFF
    )

    # Add up the weighted differences for each pair.
    weighted_differences = features.to_numpy() * LABEL_COEFFICIENTS
    total_penalty = np.sum(weighted_differences, axis=1)
    z = LABEL_INTERCEPT - total_penalty

    probabilities = 1 / (1 + np.exp(-z))

    df = df.copy()

    df["label"] = rng.binomial(1, probabilities)

    return df


if __name__ == "__main__":
    users = generate_users()

    pairs = generate_pairs(users)
    pairs.to_csv("pairs.csv", index=False)

    training_df = generate_labels(pairs)
    training_df.to_csv("training_dataset.csv", index=False)

    print("Users:", len(users))
    print("Pairs:", len(pairs))
    print("Dataset shape:", training_df.shape)

    print("\nFirst five rows:")
    print(training_df.head().to_string())

    print("\nLabel distribution:")
    counts = training_df["label"].value_counts().sort_index()

    for label, count in counts.items():
        print(f"  {label}: {count} ({count / len(training_df):.1%})")

    print("\nMissing values per column:")
    print(training_df.isna().sum().to_string())

    print("\nMin and max per feature:")
    print(training_df[PAIR_FEATURES].agg(["min", "max"]).T.to_string())
