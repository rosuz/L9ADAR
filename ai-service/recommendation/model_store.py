import joblib

from pathlib import Path


# Anchored to ai-service/, so the path does not depend on the
# directory the service or the training script is started from.
MODEL_PATH = (
    Path(__file__).resolve().parent.parent
    / "models"
    / "roommate_model.joblib"
)


def save_model(model, path=MODEL_PATH):
    path = Path(path)

    path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    # Write next to the target, then swap: a failed dump never
    # leaves a half-written model in place of the old one.
    temporary_path = path.with_name(path.name + ".tmp")

    joblib.dump(model, temporary_path)

    temporary_path.replace(path)


def load_model(path=MODEL_PATH):
    path = Path(path)

    if not path.exists():
        return None

    return joblib.load(path)
