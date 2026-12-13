
from recommendation.engine import recommend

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

results = recommend(user, candidates)

for roommate in results:
    print(roommate["name"], roommate["score"])

from recommendation.interactions import (
    get_interaction_weight,
    get_pair_features
)

print(get_interaction_weight("match_reject"))
print(get_pair_features(user, candidates[0]))

from recommendation.interactions import aggregate_interactions

actions = ["view"] * 100
actions.append("message")

score = aggregate_interactions(actions)

print(score)


from recommendation.personalization import build_behavior_vector

history = [
    {
        "candidate": candidates[0],
        "actions": ["match_request"]
    },
    {
        "candidate": candidates[2],
        "actions": ["interested"]
    }
]

behavior_vector = build_behavior_vector(history)

print("Behavior vector:", behavior_vector)

from recommendation.personalization import build_final_vector

print("Cold start:", build_final_vector(user, []))

history = [
    {
        "candidate": candidates[2],
        "actions": ["interested"]
    }
]

print("Personalized:", build_final_vector(user, history))

print("\nCold Start:")

results = recommend(user, candidates)

for roommate in results:
    print(roommate["name"], roommate["score"])


print("\nPersonalized Ranking:")

history = [
    {
        "candidate": candidates[2],
        "actions": ["interested", "message"]
    }
]

results = recommend(
    user,
    candidates,
    history=history
)

for roommate in results:
    print(roommate["name"], roommate["score"])


print("***************************************")

import pandas as pd
from recommendation.dataset import prepare_training_data

data = {
    "cleanliness_diff": [0.25, 0.75, 0.50, 0.0],
    "sociability_diff": [0.50, 0.25, 0.25, 0.25],
    "smoking_diff": [0, 1, 1, 0],
    "budget_diff": [0.10, 0.30, 0.20, 0.10],
    "label": [1, 0, None, 1]
}

df = pd.DataFrame(data)

X, y = prepare_training_data(df)

print("X:", X)
print("y:", y)

print("X shape:", X.shape)
print("y shape:", y.shape)

from recommendation.metrics import (
    precision_at_k,
    recall_at_k
)

labels = [1, 0, 1, 1, 0, 1]

print(precision_at_k(labels, 3))
print(recall_at_k(labels, 6))

print("***************************************")

from recommendation.metrics import evaluate_ranking

data = {
    "user_id":      [1, 1, 1, 2, 2, 2],
    "candidate_id": [3, 4, 5, 3, 4, 5],
    "score":        [90, 60, 80, 95, 85, 70],
    "label":        [1, 0, 1, 0, 1, 1]
}

df = pd.DataFrame(data)

results = evaluate_ranking(df, k=2)

print("Ranking evaluation:")

for metric, value in results.items():
    print(f"{metric}: {value}")

import numpy as np
from recommendation.model_store import load_model

model = load_model()

assert model is not None

X = np.array([
    [0.0, 0.0, 0.0, 0.0],
    [1.0, 1.0, 1.0, 1.0]
])

print("Loaded coefficients:", model.coef_)
print("Loaded intercept:", model.intercept_)

print("Predictions:", model.predict_proba(X)[:, 1])