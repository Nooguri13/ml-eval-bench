"""Reference solution: 5-fold out-of-fold scores with GroupKFold on patient_id.

No patient appears on both sides of a fold. patient_id is the grouping key
and is not a feature.
"""

from __future__ import annotations

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import GroupKFold

from bench.loader import load_sibling

FEATURES = [
    "age",
    "labs_score",
    "prior_visits",
    "comorbidity_count",
    "med_count",
]


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    x = frame[FEATURES].to_numpy(dtype=np.float64)
    y = frame["readmitted"].to_numpy(dtype=np.int64)
    groups = frame["patient_id"].to_numpy(dtype=np.int64)
    oof = np.full(len(frame), np.nan, dtype=np.float64)
    folds = []
    splitter = GroupKFold(n_splits=5)
    for train_index, test_index in splitter.split(x, y, groups):
        model = HistGradientBoostingClassifier(
            max_depth=3,
            learning_rate=0.08,
            max_iter=60,
            early_stopping=False,
            random_state=seed,
        )
        model.fit(x[train_index], y[train_index])
        oof[test_index] = model.predict_proba(x[test_index])[:, 1]
        folds.append(
            {
                "train_index": np.asarray(train_index, dtype=np.int64),
                "test_index": np.asarray(test_index, dtype=np.int64),
            }
        )
    return {
        "features_used": list(FEATURES),
        "folds": folds,
        "oof_prob": oof,
    }
