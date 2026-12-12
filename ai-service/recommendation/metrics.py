def precision_at_k(labels, k):
    return sum(labels[:k]) / k


def recall_at_k(labels, k):
    total_relevant = sum(labels)

    if total_relevant == 0:
        return 0.0

    return sum(labels[:k]) / total_relevant