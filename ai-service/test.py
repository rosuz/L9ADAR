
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

print(get_interaction_weight("favorite"))
print(get_interaction_weight("match_reject"))
print(get_pair_features(user, candidates[0]))

from recommendation.interactions import aggregate_interactions

actions = ["view"] * 100
actions.append("favorite")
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