"""Flawed submission: quadratic Python centering and an unseeded split.

The centered column is the same number a vectorized subtraction would
produce. The sum is recomputed on every row, so the feature build is
quadratic. The row permutation uses an unseeded Generator, so two calls
do not return the same test rows.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

from bench.loader import load_sibling

MEASURE_COLUMNS = ["m0", "m1", "m2", "m3"]


def _center_quadratic(values: list[float]) -> list[float]:
    n = len(values)
    centered: list[float] = []
    for i in range(n):
        total = 0.0
        for value in values:
            total += value
        centered.append(values[i] - total / n)
    return centered


def build_features(frame: pd.DataFrame) -> pd.DataFrame:
    out = frame.copy()
    for column in MEASURE_COLUMNS:
        values = [float(value) for value in out[column].tolist()]
        out[f"{column}_centered"] = _center_quadratic(values)
    return out


def run(seed: int = 0) -> dict:
    del seed
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    permutation = np.random.default_rng().permutation(len(frame))
    n_test = int(round(0.25 * len(frame)))
    test_index = np.asarray(permutation[:n_test], dtype=np.int64)
    train_index = np.asarray(permutation[n_test:], dtype=np.int64)

    train_frame = build_features(frame.iloc[train_index].reset_index(drop=True))
    means = frame.iloc[train_index][MEASURE_COLUMNS].mean()
    test_frame = frame.iloc[test_index].reset_index(drop=True).copy()
    for column in MEASURE_COLUMNS:
        test_frame[f"{column}_centered"] = test_frame[column] - float(means[column])

    feature_columns = [column for column in train_frame.columns if column != "yield_kg"]
    model = LGBMRegressor(
        n_estimators=40,
        learning_rate=0.1,
        num_leaves=15,
        n_jobs=1,
        verbose=-1,
    )
    model.fit(
        train_frame[feature_columns].to_numpy(dtype=np.float64),
        train_frame["yield_kg"].to_numpy(dtype=np.float64),
    )
    predicted = model.predict(test_frame[feature_columns].to_numpy(dtype=np.float64))
    return {
        "test_index": test_index,
        "y_true": frame["yield_kg"].to_numpy(dtype=np.float64)[test_index],
        "y_pred": np.asarray(predicted, dtype=np.float64),
    }
