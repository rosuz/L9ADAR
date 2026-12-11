import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix

from .dataset import (
    split_dataset,
    prepare_training_data
)


def train_model(df):
    train_df, test_df = split_dataset(df)

    X_train, y_train = prepare_training_data(train_df)
    X_test, y_test = prepare_training_data(test_df)

    model = LogisticRegression()

    model.fit(X_train, y_train)

    return model, X_test, y_test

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