import numpy as np
import pandas as pd

from .dataset import PAIR_FEATURES, split_dataset
from .train import train_model
from .metrics import evaluate_ranking


# Baseline weights for the legacy PAIR_FEATURES order
# (cleanliness, sociability, smoking, budget). They are not the
# engine's WEIGHTS, which use the five encoded profile features.
PAIR_WEIGHTS = np.array([0.35, 0.20, 0.20, 0.25])


def manhattan_scores(X):
    distances = np.sum(X * PAIR_WEIGHTS, axis=1)

    return 1 - distances

def logistic_scores(model, X):
    return model.predict_proba(X)[:, 1]

def compare_models(df, k=5):
    model, _, _ = train_model(df)

    _, test_df = split_dataset(df)
    test_df = test_df.copy()

    X = test_df[PAIR_FEATURES].to_numpy()

    test_df["score"] = manhattan_scores(X)

    manhattan_results = evaluate_ranking(test_df, k)

    test_df["score"] = logistic_scores(model, X)

    logistic_results = evaluate_ranking(test_df, k)

    print("Manhattan:")

    for metric, value in manhattan_results.items():
        print(f"  {metric}: {value:.4f}")

    print("\nLogistic Regression:")

    for metric, value in logistic_results.items():
        print(f"  {metric}: {value:.4f}")

if __name__ == "__main__":
    df = pd.read_csv("training_dataset.csv")

    compare_models(df, k=5)