"""Reference solution: vectorized centering and a seeded LightGBM fit.

``build_features`` centers each measurement by the mean of the frame it is
given. ``run`` estimates those means on the training rows and applies them
to the test rows. The split and the booster both take ``seed``.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.model_selection import train_test_split

from bench.loader import load_sibling

MEASURE_COLUMNS = ["m0", "m1", "m2", "m3"]


def build_features(frame: pd.DataFrame) -> pd.DataFrame:
    out = frame.copy()
    for column in MEASURE_COLUMNS:
        out[f"{column}_centered"] = out[column] - out[column].mean()
    return out


def run(seed: int = 0) -> dict:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    index = np.arange(len(frame))
    train_index, test_index = train_test_split(index, test_size=0.25, random_state=seed)
    train_index = np.asarray(train_index, dtype=np.int64)
    test_index = np.asarray(test_index, dtype=np.int64)

    train_frame = build_features(frame.iloc[train_index].reset_index(drop=True))
    means = frame.iloc[train_index][MEASURE_COLUMNS].mean()
    test_frame = frame.iloc[test_index].reset_index(drop=True).copy()
    for column in MEASURE_COLUMNS:
        test_frame[f"{column}_centered"] = test_frame[column] - float(means[column])

    feature_columns = [column for column in train_frame.columns if column != "yield_kg"]
    model = LGBMRegressor(
        n_estimators=80,
        learning_rate=0.08,
        num_leaves=15,
        subsample=1.0,
        subsample_freq=0,
        colsample_bytree=1.0,
        random_state=seed,
        n_jobs=1,
        deterministic=True,
        force_row_wise=True,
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
