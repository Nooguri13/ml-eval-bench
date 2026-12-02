"""Sensor readings for a pass/fail inspection.

The label is a noisy linear function of the eight sensors. A small MLP with
a moderate step size fits it. A large initialization and a large SGD step
diverge.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

FEATURE_COLUMNS = [f"s{i}" for i in range(8)]
TARGET = "pass_fail"


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = 1200
    readings = rng.normal(size=(n, len(FEATURE_COLUMNS)))
    weights = np.array([4.8, -4.0, 3.4, 2.6, -2.2, 1.6, -1.0, 0.8])
    logit = readings @ weights + rng.normal(0.0, 0.05, size=n)
    prob = 1.0 / (1.0 + np.exp(-logit))
    label = rng.binomial(1, prob).astype(np.int64)
    frame = pd.DataFrame(readings, columns=FEATURE_COLUMNS)
    frame[TARGET] = label
    return frame


def prescribed_split(df: pd.DataFrame, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    index = np.arange(len(df))
    target = df[TARGET].to_numpy()
    train_index, test_index = train_test_split(
        index,
        test_size=0.20,
        random_state=seed,
        stratify=target,
    )
    return train_index.astype(np.int64), test_index.astype(np.int64)


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows)")


if __name__ == "__main__":
    main()
