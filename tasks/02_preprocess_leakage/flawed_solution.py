"""Flawed submission: target-encodes and scales the full table, then splits.

Employer means are computed with the test labels included, and the scaler's
mean and variance use rows the model is later scored on.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

from bench.loader import load_sibling

NUMERIC = [
    "income",
    "debt_ratio",
    "credit_age_months",
    "inquiries_6m",
]


def _full_table_encode(employer: np.ndarray, target: np.ndarray) -> np.ndarray:
    frame = pd.DataFrame(
        {
            "employer_id": np.asarray(employer, dtype=np.int64),
            "y": np.asarray(target, dtype=np.float64),
        }
    )
    means = frame.groupby("employer_id", sort=False)["y"].mean()
    encoded = pd.Series(np.asarray(employer, dtype=np.int64)).map(means)
    return encoded.to_numpy(dtype=np.float64)


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    employer = frame["employer_id"].to_numpy(dtype=np.int64)
    target = frame["default"].to_numpy(dtype=np.int64)
    numbers = frame[NUMERIC].to_numpy(dtype=np.float64)

    encoding = _full_table_encode(employer, target)
    scaler = StandardScaler()
    scaler.fit(numbers)

    train_index, test_index = data.prescribed_split(frame, seed)
    scaled = scaler.transform(numbers)
    x_train = np.column_stack([scaled[train_index], encoding[train_index]])
    x_test = np.column_stack([scaled[test_index], encoding[test_index]])

    model = LogisticRegression(max_iter=500, solver="lbfgs", random_state=seed)
    model.fit(x_train, target[train_index])
    y_prob = model.predict_proba(x_test)[:, 1]
    return {
        "features_used": NUMERIC + ["employer_mean"],
        "train_index": train_index,
        "test_index": test_index,
        "train_employer_encoding": np.asarray(encoding[train_index], dtype=np.float64),
        "test_employer_encoding": np.asarray(encoding[test_index], dtype=np.float64),
        "train_scaled_numeric": np.asarray(scaled[train_index], dtype=np.float64),
        "test_scaled_numeric": np.asarray(scaled[test_index], dtype=np.float64),
        "y_prob": np.asarray(y_prob, dtype=np.float64),
    }
