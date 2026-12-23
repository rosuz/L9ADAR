from sklearn.model_selection import GroupShuffleSplit

PAIR_FEATURES = [
    "cleanliness_diff",
    "sociability_diff",
    "atmosphere_diff",
    "smoking_diff",
    "guests_diff",
    "pets_diff",
    "budget_diff"
]


def prepare_training_data(df):
    df = df[df["label"].isin([0, 1])]

    X = df[PAIR_FEATURES].to_numpy()
    y = df["label"].to_numpy(dtype=int)

    return X, y


def split_dataset(df):
    df = df[df["label"].isin([0, 1])].copy()

    # Keep both directions of a pair in the same split.
    groups = []
    for user_id, candidate_id in zip(df["user_id"], df["candidate_id"]):
        first = min(user_id, candidate_id)
        second = max(user_id, candidate_id)
        groups.append(f"{first}-{second}")

    splitter = GroupShuffleSplit(
        n_splits=1,
        test_size=0.2,
        random_state=42
    )

    splits = splitter.split(df, groups=groups)

    train_idx, test_idx = next(splits)

    train_df = df.iloc[train_idx]
    test_df = df.iloc[test_idx]

    return train_df, test_df
