import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score
)
from .dataset import (
    split_dataset,
    prepare_training_data
)
from .model_store import save_model


def train_model(df):
    train_df, test_df = split_dataset(df)

    X_train, y_train = prepare_training_data(train_df)
    X_test, y_test = prepare_training_data(test_df)

    model = LogisticRegression()

    model.fit(X_train, y_train)

    return model, X_test, y_test


def evaluate_model(model, X_test, y_test):
    y_pred = model.predict(X_test)

    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred, labels=[0, 1]))

    print("Accuracy:", accuracy_score(y_test, y_pred))
    print("Precision:", precision_score(
        y_test, y_pred, zero_division=0
    ))
    print("Recall:", recall_score(
        y_test, y_pred, zero_division=0
    ))
    print("F1 Score:", f1_score(
        y_test, y_pred, zero_division=0
    ))


if __name__ == "__main__":

    df = pd.read_csv("training_dataset.csv")

    model, X_test, y_test = train_model(df)

    print("Coefficients:", model.coef_)
    print("Intercept:", model.intercept_)
    print("Test accuracy:", model.score(X_test, y_test))
    
    y_pred = model.predict(X_test)

    matrix = confusion_matrix(
        y_test,
        y_pred,
        labels=[0, 1]
    )

    print("Confusion Matrix:")
    print(matrix)
    evaluate_model(model, X_test, y_test)
    
    save_model(model)
    print("Model saved successfully!")