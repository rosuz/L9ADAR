import numpy as np
import pandas as pd
from recommendation.interactions import get_pair_features


def generate_users(n_users=100):
    rng = np.random.default_rng(42)

    data = {
        "user_id": np.arange(1, n_users + 1),
        "cleanliness": rng.integers(1, 6, n_users),
        "sociability": rng.integers(1, 6, n_users),
        "smoking": rng.integers(0, 2, n_users),
        "budget": rng.integers(1000, 5001, n_users),
        "available": np.ones(n_users, dtype=bool)
    }

    return pd.DataFrame(data)

def generate_pairs(users):
    pairs = []

    records = users.to_dict(orient="records")

    for user in records:
        for candidate in records:

            if user["user_id"] == candidate["user_id"]:
                continue

            features = get_pair_features(user, candidate)

            pairs.append({
                "user_id": user["user_id"],
                "candidate_id": candidate["user_id"],
                "cleanliness_diff": features[0],
                "sociability_diff": features[1],
                "smoking_diff": features[2],
                "budget_diff": features[3]
            })

    return pd.DataFrame(pairs)

if __name__ == "__main__":
    users = generate_users(100)

    pairs = generate_pairs(users)

    print(pairs.head())
    print(pairs.shape)

    pairs.to_csv("pairs.csv", index=False)