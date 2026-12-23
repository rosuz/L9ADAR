import numbers

import numpy as np


DEFAULT_BETA = 0.5


def validate_beta(beta):
    if (isinstance(beta, bool)
        or not isinstance(beta, numbers.Real)
        or not 0 <= beta <= 1):
        raise ValueError(f"Beta must be between 0 and 1, got {beta!r}")


def logistic_scores(model, X):
    probabilities = model.predict_proba(X)
    scores = []

    # Each row contains the probabilities for classes 0 (no match) and 1 (match).
    for row in probabilities:
        scores.append(row[1])

    return np.array(scores)


def hybrid_scores(compatibility_scores, ml_scores=None, beta=DEFAULT_BETA):
    validate_beta(beta)

    if ml_scores is None:
        return compatibility_scores

    return ((1 - beta) * compatibility_scores + beta * ml_scores)
