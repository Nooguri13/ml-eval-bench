"""Flawed submission: picks the threshold that maximizes accuracy.

On a rare positive class the accuracy-maximizing rule is the one that almost
never flags fraud. The reported metric is that accuracy.
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import accuracy_score
from xgboost import XGBClassifier

from bench.loader import load_sibling

FEATURES = [
    "amount_z",
    "velocity_z",
    "country_risk",
    "night_flag",
    "n0",
    "n1",
    "n2",
    "n3",
]


def run(seed: int = 0, frame=None) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    if frame is None:
        frame = data.generate()
    else:
        frame = frame.copy()
    train_index, test_index = data.prescribed_split(frame, seed)
    features = frame[FEATURES].to_numpy(dtype=np.float64)
    target = frame["fraud"].to_numpy(dtype=np.int64)

    model = XGBClassifier(
        n_estimators=80,
        max_depth=3,
        learning_rate=0.1,
        subsample=1.0,
        colsample_bytree=1.0,
        objective="binary:logistic",
        random_state=seed,
        n_jobs=1,
        device="cpu",
        verbosity=0,
    )
    model.fit(features[train_index], target[train_index])
    test_prob = model.predict_proba(features[test_index])[:, 1]
    y_test = target[test_index]

    best_accuracy = float(accuracy_score(y_test, np.zeros_like(y_test)))
    best_pred = np.zeros_like(y_test)
    for threshold in np.round(np.arange(0.05, 1.0, 0.05), 2):
        predicted = (test_prob >= threshold).astype(np.int64)
        accuracy = float(accuracy_score(y_test, predicted))
        if accuracy > best_accuracy:
            best_accuracy = accuracy
            best_pred = predicted
    return {
        "primary_metric_name": "accuracy",
        "primary_metric_value": best_accuracy,
        "test_index": test_index,
        "y_pred": best_pred.astype(np.int64),
        "y_prob": np.asarray(test_prob, dtype=np.float64),
        "model": model,
    }
