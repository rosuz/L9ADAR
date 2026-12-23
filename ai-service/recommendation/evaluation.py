import math

import numpy as np
import pandas as pd

from .dataset import PAIR_FEATURES, split_dataset
from .distance import weighted_distance
from .engine import WEIGHTS
from .hybrid import hybrid_scores, logistic_scores
from .metrics import evaluate_ranking
from .train import fit_pipeline


BETAS = (0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0)


def manhattan_scores(X):
    scores = []
    for row in X:
        scores.append(1 - weighted_distance(row, WEIGHTS))

    return np.clip(scores, 0, 1)


def split_evaluation_data(df):
    train_df, test_df = split_dataset(df)

    fit_df, validation_df = split_dataset(train_df)

    return train_df, fit_df, validation_df, test_df


def score_partition(model, df):
    X = df[PAIR_FEATURES].to_numpy()

    return manhattan_scores(X), logistic_scores(model, X)


def rank(df, scores, k):
    return evaluate_ranking(df.assign(score=scores), k)


def select_beta(validation_df, manhattan, logistic, k=5, betas=BETAS):
    results = {}
    for beta in betas:
        scores = hybrid_scores(manhattan, logistic, beta)
        results[beta] = rank(validation_df, scores, k)

    if results[betas[0]]["evaluated_users"] == 0:
        raise ValueError("No validation user has a relevant candidate")

    best = betas[0]

    for beta in betas:
        if results[beta]["ndcg"] > results[best]["ndcg"]:
            best = beta

    return best, results


def compare_models(df, k=5, betas=BETAS):
    train_df, fit_df, validation_df, test_df = split_evaluation_data(df)

    validation_manhattan, validation_logistic = score_partition(
        fit_pipeline(fit_df),
        validation_df
    )

    beta, validation_results = select_beta(
        validation_df,
        validation_manhattan,
        validation_logistic,
        k,
        betas
    )

    manhattan, logistic = score_partition(
        fit_pipeline(train_df),
        test_df
    )

    test_results = {
        "Manhattan": rank(test_df, manhattan, k),
        "Logistic Regression": rank(test_df, logistic, k),
        f"Hybrid (beta={beta:.1f})": rank(
            test_df,
            hybrid_scores(manhattan, logistic, beta),
            k
        )
    }

    return beta, validation_results, test_results


def format_metric(value):
    return "n/a" if math.isnan(value) else f"{value:.4f}"


def print_table(title, label, results, k):
    precision_label = f"P@{k}"
    recall_label = f"R@{k}"
    ndcg_label = f"NDCG@{k}"

    print(f"\n{title}")
    print(
        f"{label:<24}{precision_label:>9}{recall_label:>9}{ndcg_label:>9}"
        f"{'Users':>7}{'Skipped':>9}"
    )

    for name, result in results.items():
        precision = format_metric(result["precision"])
        recall = format_metric(result["recall"])
        ndcg = format_metric(result["ndcg"])

        print(
            f"{name:<24}{precision:>9}{recall:>9}{ndcg:>9}"
            f"{result['evaluated_users']:>7}{result['skipped_users']:>9}"
        )


if __name__ == "__main__":
    k = 5

    df = pd.read_csv("training_dataset.csv")

    train_df, fit_df, validation_df, test_df = split_evaluation_data(df)

    print(
        "Profile-based ranking only: the synthetic dataset has no "
        "interaction histories,\nso behavioral personalization is "
        "not part of this evaluation."
    )
    print(
        f"\nPairs: fit {len(fit_df)}, validation {len(validation_df)}, "
        f"test {len(test_df)} (final model refitted on {len(train_df)})"
    )

    beta, validation_results, test_results = compare_models(df, k)

    validation_rows = {}
    for value, result in validation_results.items():
        validation_rows[f"{value:.1f}"] = result

    print_table(
        "Validation (beta selection)",
        "Beta",
        validation_rows,
        k
    )

    print(f"\nSelected beta: {beta:.1f} (highest validation NDCG@{k})")

    print_table("Test", "Method", test_results, k)
