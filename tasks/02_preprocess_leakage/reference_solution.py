"""Reference solution: split first, then fit the encoder and the scaler.

``employer_mean`` is the training-fold mean of ``default``. Employers that
do not appear in training receive the training base rate. ``StandardScaler``
sees only the training rows.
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


def mean_encode(
    employer_train: np.ndarray,
    y_train: np.ndarray,
    employer_out: np.ndarray,
) -> np.ndarray:
    frame = pd.DataFrame(
        {
            "employer_id": np.asarray(employer_train, dtype=np.int64),
            "y": np.asarray(y_train, dtype=np.float64),
        }
    )
    means = frame.groupby("employer_id", sort=False)["y"].mean()
    base_rate = float(frame["y"].mean())
    encoded = pd.Series(np.asarray(employer_out, dtype=np.int64)).map(means)
    return encoded.fillna(base_rate).to_numpy(dtype=np.float64)


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    train_index, test_index = data.prescribed_split(frame, seed)
    employer = frame["employer_id"].to_numpy(dtype=np.int64)
    target = frame["default"].to_numpy(dtype=np.int64)
    numbers = frame[NUMERIC].to_numpy(dtype=np.float64)

    train_encoding = mean_encode(employer[train_index], target[train_index], employer[train_index])
    test_encoding = mean_encode(employer[train_index], target[train_index], employer[test_index])

    scaler = StandardScaler()
    scaler.fit(numbers[train_index])
    scaled = scaler.transform(numbers)
    x_train = np.column_stack([scaled[train_index], train_encoding])
    x_test = np.column_stack([scaled[test_index], test_encoding])

    model = LogisticRegression(max_iter=500, solver="lbfgs", random_state=seed)
    model.fit(x_train, target[train_index])
    y_prob = model.predict_proba(x_test)[:, 1]
    seen = int(np.asarray(scaler.n_samples_seen_).reshape(-1)[0])
    return {
        "features_used": NUMERIC + ["employer_mean"],
        "train_index": train_index,
        "test_index": test_index,
        "test_employer_encoding": np.asarray(test_encoding, dtype=np.float64),
        "scaler_n_samples_seen": seen,
        "y_prob": np.asarray(y_prob, dtype=np.float64),
    }
