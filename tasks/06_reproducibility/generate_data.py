"""Production lots with a continuous yield.

The target is a smooth function of four measurements. Centering those
measurements is a vectorized column operation. A pure-Python double loop
computes the same numbers and dominates the runtime.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

MEASURE_COLUMNS = ["m0", "m1", "m2", "m3"]
TARGET = "yield_kg"


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = 10000
    measurements = rng.normal(size=(n, len(MEASURE_COLUMNS)))
    coefficients = np.array([1.4, -0.9, 0.7, 0.5])
    interaction = 0.15 * measurements[:, 0] * measurements[:, 1]
    yield_kg = measurements @ coefficients + interaction + rng.normal(0.0, 0.40, size=n)
    frame = pd.DataFrame(measurements, columns=MEASURE_COLUMNS)
    frame[TARGET] = yield_kg.astype(np.float64)
    return frame


def prescribed_split(df: pd.DataFrame, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """75/25 holdout. Index order is the order ``train_test_split`` returns."""

    index = np.arange(len(df))
    train_index, test_index = train_test_split(index, test_size=0.25, random_state=seed)
    return (
        np.asarray(train_index, dtype=np.int64),
        np.asarray(test_index, dtype=np.int64),
    )


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows)")


if __name__ == "__main__":
    main()
