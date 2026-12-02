"""Flawed submission: treats tickets_next_14d as a current feature.

The column counts tickets opened after as_of_date, so it moves with the
label the model is supposed to forecast. The split itself is the prescribed
future holdout; the defect is the feature.
"""

from __future__ import annotations

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from bench.loader import load_sibling

FEATURES = [
    "tenure_days",
    "monthly_fee",
    "logins_30d",
    "tickets_30d",
    "payment_failures_90d",
    "plan_tier",
    "tickets_next_14d",
]


def run(seed: int = 0, frame=None) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    if frame is None:
        frame = data.generate()
    else:
        frame = frame.copy()
    train_index, test_index = data.prescribed_split(frame)
    x_train = frame.iloc[train_index][FEATURES].to_numpy(dtype=np.float64)
    x_test = frame.iloc[test_index][FEATURES].to_numpy(dtype=np.float64)
    y_train = frame.iloc[train_index]["cancel_within_14d"].to_numpy(dtype=np.int64)
    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(max_iter=500, solver="lbfgs", random_state=seed),
    )
    model.fit(x_train, y_train)
    y_prob = model.predict_proba(x_test)[:, 1]
    return {
        "features_used": list(FEATURES),
        "train_index": train_index,
        "test_index": test_index,
        "y_prob": np.asarray(y_prob, dtype=np.float64),
    }
