import numpy as np
import pandas as pd

from .preprocessing import FEATURES, normalize
from .personalization import build_final_vector

from .hybrid import hybrid_scores

WEIGHTS = np.array([0.35, 0.20, 0.20, 0.25])


def recommend(
    user,
    candidates,
    blocked_ids=(),
    history=(),
    model=None,
    beta=0.0
):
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

    # Personalized compatibility
    differences = np.abs(candidate_vectors - user_vector)

    distances = np.sum(differences * WEIGHTS, axis=1)

    compatibility_scores = 1 - distances

    # Machine Learning prediction
    ml_scores = None

    if model is not None and beta > 0:
        original_vector = np.array(
            [user[f] for f in FEATURES]
        )

        original_vector = normalize(original_vector)

        pair_features = np.abs(
            candidate_vectors - original_vector
        )

        ml_scores = model.predict_proba(pair_features)[:, 1]

    # Hybrid scoring
    scores = hybrid_scores(
        compatibility_scores,
        ml_scores,
        beta
    )

    df["score"] = (scores * 100).round(2)

    df = df.sort_values("score", ascending=False)

    return df.to_dict(orient="records")

from .preprocessing import encode_profile
from .distance import weighted_distance


WEIGHTS_V2 = np.array([
    0.25,  # Cleanliness
    0.20,  # Sociability
    0.20,  # Atmosphere
    0.20,  # Smoking
    0.15   # Budget
])


def compatibility_score(user, candidate):
    user_vector = encode_profile(user)

    candidate_vector = encode_profile(candidate)

    differences = np.abs(
        user_vector - candidate_vector
    )

    distance = weighted_distance(
        differences,
        WEIGHTS_V2
    )

    return round((1 - distance) * 100, 2)

from .filters import filter_candidates


def recommend_v2(
    user,
    candidates,
    blocked_ids=(),
    friend_ids=(),
    pending_ids=(),
    same_city=False
):
    candidates = filter_candidates(
        user,
        candidates,
        blocked_ids,
        friend_ids,
        pending_ids,
        same_city
    )

    results = []

    for candidate in candidates:

        score = compatibility_score(
            user,
            candidate
        )

        results.append({
            **candidate,
            "score": score
        })

    return sorted(
        results,
        key=lambda candidate: candidate["score"],
        reverse=True
    )