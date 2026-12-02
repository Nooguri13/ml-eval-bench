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
    *,
    on_train: bool,
) -> np.ndarray:
    """Category means from the training rows.

    ``on_train`` leaves each training row out of its own category mean so a
    one-row employer is not encoded as its own label.
    """

    employer_train = np.asarray(employer_train, dtype=np.int64)
    y_train = np.asarray(y_train, dtype=np.float64)
    employer_out = np.asarray(employer_out, dtype=np.int64)
    frame = pd.DataFrame({"employer_id": employer_train, "y": y_train})
    stats = frame.groupby("employer_id", sort=False)["y"].agg(["sum", "count"])
    if not on_train:
        means = stats["sum"] / stats["count"]
        base_rate = float(y_train.mean())
        encoded = pd.Series(employer_out).map(means)
        return encoded.fillna(base_rate).to_numpy(dtype=np.float64)
    cat_sum = pd.Series(employer_out).map(stats["sum"]).to_numpy(dtype=np.float64)
    cat_count = pd.Series(employer_out).map(stats["count"]).to_numpy(dtype=np.float64)
    encoded = np.empty(employer_out.shape[0], dtype=np.float64)
    multi = cat_count > 1
    encoded[multi] = (cat_sum[multi] - y_train[multi]) / (cat_count[multi] - 1.0)
    single = ~multi
    others = max(y_train.shape[0] - 1, 1)
    encoded[single] = (float(y_train.sum()) - y_train[single]) / others
    return encoded


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    train_index, test_index = data.prescribed_split(frame, seed)
    employer = frame["employer_id"].to_numpy(dtype=np.int64)
    target = frame["default"].to_numpy(dtype=np.int64)
    numbers = frame[NUMERIC].to_numpy(dtype=np.float64)

    train_encoding = mean_encode(
        employer[train_index], target[train_index], employer[train_index], on_train=True
    )
    test_encoding = mean_encode(
        employer[train_index], target[train_index], employer[test_index], on_train=False
    )

    scaler = StandardScaler()
    scaler.fit(numbers[train_index])
    scaled = scaler.transform(numbers)
    x_train = np.column_stack([scaled[train_index], train_encoding])
    x_test = np.column_stack([scaled[test_index], test_encoding])

    model = LogisticRegression(max_iter=500, solver="lbfgs", random_state=seed)
    model.fit(x_train, target[train_index])
    y_prob = model.predict_proba(x_test)[:, 1]
    return {
        "features_used": NUMERIC + ["employer_mean"],
        "train_index": train_index,
        "test_index": test_index,
        "train_employer_encoding": np.asarray(train_encoding, dtype=np.float64),
        "test_employer_encoding": np.asarray(test_encoding, dtype=np.float64),
        "train_scaled_numeric": np.asarray(scaled[train_index], dtype=np.float64),
        "test_scaled_numeric": np.asarray(scaled[test_index], dtype=np.float64),
        "y_prob": np.asarray(y_prob, dtype=np.float64),
    }
