import numpy as np
import pandas as pd

from .preprocessing import FEATURES, normalize
from .personalization import build_final_vector


WEIGHTS = np.array([0.35, 0.20, 0.20, 0.25])


def recommend(user, candidates, blocked_ids=(), history=()):
    df = pd.DataFrame(candidates)

    if df.empty:
        return []

    # 1. Filter candidates
    df = df[
        (df["user_id"] != user["user_id"])
        & (df["available"] == True)
        & (~df["user_id"].isin(blocked_ids))
    ].copy()

    if df.empty:
        return []

    # 2. Extract features
    user_vector = build_final_vector(user, history)

    # 3. Normalize features
    candidate_vectors = df[FEATURES].to_numpy()
    candidate_vectors = normalize(candidate_vectors)

    # 4. Calculate weighted distances
    differences = np.abs(candidate_vectors - user_vector)

    distances = np.sum(differences * WEIGHTS, axis=1)

    # 5. Calculate compatibility scores
    df["score"] = ((1 - distances) * 100).round(2)

    # 6. Rank candidates
    df = df.sort_values("score", ascending=False)

    return df.to_dict(orient="records")
