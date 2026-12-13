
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
