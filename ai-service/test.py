import numpy as np
import pandas as pd

from recommendation.dataset import prepare_training_data
from recommendation.engine import recommend
from recommendation.hybrid import hybrid_scores
from recommendation.interactions import (
    aggregate_interactions,
    get_interaction_weight,
    get_pair_features,
)
from recommendation.metrics import (
    evaluate_ranking,
    precision_at_k,
    recall_at_k,
)
from recommendation.model_store import MODEL_PATH, load_model
from recommendation.personalization import (
    build_behavior_vector,
    build_final_vector,
)


user = {
    "user_id": 1,
    "cleanliness": 5,
    "sociability": 4,
    "smoking": 0,
    "budget": 2000,
    "available": True
}

candidates = [
    {
        "user_id": 2,
        "name": "Adam",
        "cleanliness": 5,
        "sociability": 4,
        "smoking": 0,
        "budget": 2200,
        "available": True
    },
    {
        "user_id": 3,
        "name": "Omar",
        "cleanliness": 3,
        "sociability": 2,
        "smoking": 1,
        "budget": 1500,
        "available": True
    },
    {
        "user_id": 4,
        "name": "Hamza",
        "cleanliness": 4,
        "sociability": 5,
        "smoking": 0,
        "budget": 1800,
        "available": True
    }
]

history = [
    {
        "candidate": candidates[2],
        "actions": ["interested", "message"]
    }
]

# results = recommend(user, candidates)

# for roommate in results:
#     print(roommate["name"], roommate["score"])

# print(get_interaction_weight("match_reject"))
# print(get_pair_features(user, candidates[0]))

# actions = ["view"] * 100
# actions.append("message")

# score = aggregate_interactions(actions)

# print(score)


# history = [
#     {
#         "candidate": candidates[0],
#         "actions": ["match_request"]
#     },
#     {
#         "candidate": candidates[2],
#         "actions": ["interested"]
#     }
# ]

# behavior_vector = build_behavior_vector(history)

# print("Behavior vector:", behavior_vector)

# print("Cold start:", build_final_vector(user, []))

# history = [
#     {
#         "candidate": candidates[2],
#         "actions": ["interested"]
#     }
# ]

# print("Personalized:", build_final_vector(user, history))

# print("\nCold Start:")

# results = recommend(user, candidates)

# for roommate in results:
#     print(roommate["name"], roommate["score"])


# print("\nPersonalized Ranking:")

# history = [
#     {
#         "candidate": candidates[2],
#         "actions": ["interested", "message"]
#     }
# ]

# results = recommend(
#     user,
#     candidates,
#     history=history
# )

# for roommate in results:
#     print(roommate["name"], roommate["score"])


# print("***************************************")

# data = {
#     "cleanliness_diff": [0.25, 0.75, 0.50, 0.0],
#     "sociability_diff": [0.50, 0.25, 0.25, 0.25],
#     "smoking_diff": [0, 1, 1, 0],
#     "budget_diff": [0.10, 0.30, 0.20, 0.10],
#     "label": [1, 0, None, 1]
# }

# df = pd.DataFrame(data)

# X, y = prepare_training_data(df)

# print("X:", X)
# print("y:", y)

# print("X shape:", X.shape)
# print("y shape:", y.shape)

# labels = [1, 0, 1, 1, 0, 1]

# print(precision_at_k(labels, 3))
# print(recall_at_k(labels, 6))

# print("***************************************")

# data = {
#     "user_id":      [1, 1, 1, 2, 2, 2],
#     "candidate_id": [3, 4, 5, 3, 4, 5],
#     "score":        [90, 60, 80, 95, 85, 70],
#     "label":        [1, 0, 1, 0, 1, 1]
# }

# df = pd.DataFrame(data)

# results = evaluate_ranking(df, k=2)

# print("Ranking evaluation:")

# for metric, value in results.items():
#     print(f"{metric}: {value}")

# model = load_model()

# assert model is not None

# X = np.array([
#     [0.0, 0.0, 0.0, 0.0],
#     [1.0, 1.0, 1.0, 1.0]
# ])

# print("Loaded coefficients:", model.coef_)
# print("Loaded intercept:", model.intercept_)

# print("Predictions:", model.predict_proba(X)[:, 1])

compatibility = np.array([0.97, 0.87, 0.50])
ml = np.array([0.75, 0.90, 0.20])

print("Without ML:")
print(hybrid_scores(compatibility))

print("With ML:")
print(hybrid_scores(compatibility, ml))

print("ML only:")
print(hybrid_scores(compatibility, ml, beta=1))

model = load_model()

assert model is not None, (
    f"No trained model found at {MODEL_PATH}. "
    "Run `.venv/bin/python -m recommendation.train` from ai-service first."
)

print("\nPersonalized Compatibility:")

results = recommend(
    user,
    candidates,
    history=history
)

for candidate in results:
    print(candidate["name"], candidate["score"])


print("\nHybrid Ranking:")

results = recommend(
    user,
    candidates,
    history=history,
    model=model,
    beta=0.3
)

for candidate in results:
    print(candidate["name"], candidate["score"])

baseline = recommend(
    user, candidates, history=history
)

fallback = recommend(
    user, candidates,
    history=history,
    model=None,
    beta=0.3
)

disabled_ml = recommend(
    user, candidates,
    history=history,
    model=model,
    beta=0
)

assert baseline == fallback
assert baseline == disabled_ml

print("Hybrid engine tests passed!")


from recommendation.preprocessing import encode_preferences

preferences = {
    "cleanliness": "Very tidy",
    "sociability": "I enjoy a mix of both",
    "atmosphere": "Quiet most of the time",
    "smoking": False
}

vector = encode_preferences(preferences)

print("Encoded preferences:", vector)

assert np.allclose(vector, [1.0, 0.5, 0.0, 0.0])


from recommendation.distance import weighted_distance

weights = np.array([
    0.25, 0.20, 0.20, 0.20, 0.15
])

differences = np.array([
    0.5, 0.0, 0.5, 0.0, np.nan
])

distance = weighted_distance(differences, weights)

score = (1 - distance) * 100

print("Distance:", distance)
print("Compatibility:", score)

user_v2 = {
    "id": "user-1",
    "budget": 2000,
    "preferences": {
        "cleanliness": "Very tidy",
        "sociability": "I enjoy a mix of both",
        "atmosphere": "Quiet most of the time",
        "smoking": False
    }
}

from recommendation.engine import compatibility_score

candidate_v2 = {
    "id": "user-2",
    "budget": 2200,
    "preferences": {
        "cleanliness": "Mostly tidy",
        "sociability": "I enjoy a mix of both",
        "atmosphere": "Quiet most of the time",
        "smoking": False
    }
}

print("With budget:")
print(compatibility_score(user_v2, candidate_v2))

candidate_v2["budget"] = None

print("Without budget:")
print(compatibility_score(user_v2, candidate_v2))

from recommendation.filters import filter_candidates

user_filter = {
    "id": "user-1",
    "city": "Rabat"
}

candidates_filter = [
    {
        "id": f"user-{i}",
        "city": "Rabat",
        "preferences": preferences
    }
    for i in range(1, 7)
]

filtered = filter_candidates(
    user_filter,
    candidates_filter,
    blocked_ids=["user-2"],
    friend_ids=["user-3"],
    pending_ids=["user-4"]
)

print("Filtered candidates:")

for candidate in filtered:
    print(candidate["id"])