"""Production lots with a continuous yield.

The target is a smooth function of four measurements. Centering those
measurements is a vectorized column operation. A pure-Python double loop
computes the same numbers and dominates the runtime.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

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


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows)")


if __name__ == "__main__":
    main()
