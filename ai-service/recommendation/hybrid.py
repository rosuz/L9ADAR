import numpy as np


def hybrid_scores(
    compatibility_scores,
    ml_scores=None,
    beta=0.3
):
    if not 0 <= beta <= 1:
        raise ValueError("Beta must be between 0 and 1")

    if ml_scores is None:
        return compatibility_scores

    return (
        (1 - beta) * compatibility_scores
        + beta * ml_scores
    )