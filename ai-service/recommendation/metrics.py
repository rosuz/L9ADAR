import numpy as np

def precision_at_k(labels, k):
    return sum(labels[:k]) / k


def recall_at_k(labels, k):
    total_relevant = sum(labels)

    if total_relevant == 0:
        return 0.0

    return sum(labels[:k]) / total_relevant


def dcg_at_k(labels, k):
    score = 0.0

    for i, label in enumerate(labels[:k]):
        score += label / np.log2(i + 2)

    return score


def ndcg_at_k(labels, k):
    dcg = dcg_at_k(labels, k)

    ideal_labels = sorted(labels, reverse=True)
    idcg = dcg_at_k(ideal_labels, k)

    if idcg == 0:
        return 0.0

    return dcg / idcg

def evaluate_ranking(df, k=5):
    precisions = []
    recalls = []
    ndcgs = []
    skipped_users = 0

    df = df[df["label"].isin([0, 1])]

    for user_id, group in df.groupby("user_id"):

        group = group.sort_values(
            ["score", "candidate_id"],
            ascending=[False, True]
        )

        labels = group["label"].to_numpy()

        if sum(labels) == 0:
            skipped_users += 1
            continue

        actual_k = min(k, len(labels))

        precisions.append(
            precision_at_k(labels, actual_k)
        )

        recalls.append(
            recall_at_k(labels, actual_k)
        )

        ndcgs.append(
            ndcg_at_k(labels, actual_k)
        )

    def average(values):
        return float(np.mean(values)) if values else float("nan")

    return {
        "precision": average(precisions),
        "recall": average(recalls),
        "ndcg": average(ndcgs),
        "evaluated_users": len(precisions),
        "skipped_users": skipped_users
    }