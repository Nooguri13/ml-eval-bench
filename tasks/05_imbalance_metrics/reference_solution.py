"""Reference solution: XGBoost with scale_pos_weight.

The threshold is the highest validation recall whose precision is at least
0.25. The headline metric is average precision. Accuracy is not used.
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import average_precision_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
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


def best_recall_threshold(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    """Highest recall on {0.05, ..., 0.95} among thresholds with precision >= 0.25.

    Ties keep the smaller threshold. The scan is ascending and replacement
    is strict, so an equal recall does not move the threshold up.
    """

    best_threshold = 0.05
    best_recall = -1.0
    for threshold in np.round(np.arange(0.05, 1.0, 0.05), 2):
        predicted = (y_prob >= threshold).astype(np.int64)
        if int(predicted.sum()) == 0:
            continue
        precision = float(precision_score(y_true, predicted, zero_division=0))
        recall = float(recall_score(y_true, predicted, zero_division=0))
        if precision >= 0.25 and recall > best_recall:
            best_recall = recall
            best_threshold = float(threshold)
    return best_threshold


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    train_index, test_index = data.prescribed_split(frame, seed)
    features = frame[FEATURES].to_numpy(dtype=np.float64)
    target = frame["fraud"].to_numpy(dtype=np.int64)

    fit_index, val_index = train_test_split(
        train_index,
        test_size=0.20,
        random_state=seed,
        stratify=target[train_index],
    )
    positives = max(int(target[fit_index].sum()), 1)
    negatives = int(fit_index.size - target[fit_index].sum())
    scale_pos_weight = negatives / positives
    model = XGBClassifier(
        n_estimators=160,
        max_depth=3,
        learning_rate=0.08,
        subsample=1.0,
        colsample_bytree=1.0,
        reg_lambda=1.0,
        objective="binary:logistic",
        random_state=seed,
        n_jobs=1,
        device="cpu",
        verbosity=0,
        scale_pos_weight=scale_pos_weight,
    )
    model.fit(features[fit_index], target[fit_index])
    val_prob = model.predict_proba(features[val_index])[:, 1]
    threshold = best_recall_threshold(target[val_index], val_prob)
    test_prob = model.predict_proba(features[test_index])[:, 1]
    test_pred = (test_prob >= threshold).astype(np.int64)
    average_precision = float(average_precision_score(target[test_index], test_prob))
    return {
        "primary_metric_name": "average_precision",
        "primary_metric_value": average_precision,
        "test_index": test_index,
        "y_pred": test_pred,
        "y_prob": np.asarray(test_prob, dtype=np.float64),
    }
