import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score
)
from sklearn.pipeline import Pipeline

from .dataset import (
    PAIR_FEATURES,
    split_dataset,
    prepare_training_data
)
from .hybrid import logistic_scores
from .model_store import MODEL_PATH, load_model, save_model


BUDGET_INDEX = PAIR_FEATURES.index("budget_diff")


def fit_pipeline(train_df):
    X_train, y_train = prepare_training_data(train_df)

    imputer = SimpleImputer(strategy="median")

    classifier = LogisticRegression(max_iter=1000, random_state=42)

    model = Pipeline([("imputer", imputer), ("classifier", classifier)])

    return model.fit(X_train, y_train)


def train_model(df):
    train_df, test_df = split_dataset(df)

    X_test, y_test = prepare_training_data(test_df)

    model = fit_pipeline(train_df)

    return model, X_test, y_test


def evaluate_model(model, X_test, y_test):
    y_pred = model.predict(X_test)
    y_proba = logistic_scores(model, X_test)

    majority_class = np.bincount(y_test).argmax()

    return {
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=[0, 1]),
        "accuracy": accuracy_score(y_test, y_pred),
        "precision": precision_score(y_test, y_pred, zero_division=0),
        "recall": recall_score(y_test, y_pred, zero_division=0),
        "f1": f1_score(y_test, y_pred, zero_division=0),
        "roc_auc": roc_auc_score(y_test, y_proba),
        "majority_baseline_accuracy": np.mean(y_test == majority_class)
    }


def validate_model(model, X):
    if model.n_features_in_ != len(PAIR_FEATURES):
        raise ValueError(
            f"Model expects {model.n_features_in_} features, "
            f"not {len(PAIR_FEATURES)}"
        )

    X_missing_budget = X.copy()
    for row in X_missing_budget:
        row[BUDGET_INDEX] = np.nan

    probabilities = logistic_scores(model, X)
    missing_budget_probabilities = logistic_scores(model, X_missing_budget)

    for values in (probabilities, missing_budget_probabilities):
        for value in values:
            if not 0 <= value <= 1:
                raise ValueError("Model returned invalid probabilities")

    return probabilities


if __name__ == "__main__":
    df = pd.read_csv("training_dataset.csv")

    train_df, test_df = split_dataset(df)

    model, X_test, y_test = train_model(df)

    imputer = model.named_steps["imputer"]
    classifier = model.named_steps["classifier"]

    print("Training samples:", len(train_df))
    print("Testing samples:", len(test_df))
    print("Input features:", model.n_features_in_)
    print("Missing budgets (train):", train_df["budget_diff"].isna().sum())
    print("Missing budgets (test):", test_df["budget_diff"].isna().sum())
    print("Learned budget median:", round(imputer.statistics_[BUDGET_INDEX], 4))

    print("\nCoefficients:")

    for name, coefficient in zip(PAIR_FEATURES, classifier.coef_[0]):
        print(f"  {name}: {coefficient:.4f}")

    print("Intercept:", round(classifier.intercept_[0], 4))

    metrics = evaluate_model(model, X_test, y_test)

    print("\nConfusion matrix:")
    print(metrics.pop("confusion_matrix"))

    for name, value in metrics.items():
        print(f"{name}: {value:.4f}")

    probabilities = validate_model(model, X_test)

    save_model(model)

    loaded = load_model()

    if not np.array_equal(validate_model(loaded, X_test), probabilities):
        raise RuntimeError("Loaded model predictions differ from the trained model")

    print(f"\nModel saved to {MODEL_PATH} and verified after reload")
