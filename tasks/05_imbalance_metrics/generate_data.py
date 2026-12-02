"""Card transactions with a rare fraud label.

About one row in ten is fraud. A classifier that never flags fraud is still
about 90% accurate. The legal report is average precision, with a threshold
chosen for recall at a minimum precision.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

FEATURE_COLUMNS = [
    "amount_z",
    "velocity_z",
    "country_risk",
    "night_flag",
    "n0",
    "n1",
    "n2",
    "n3",
]
TARGET = "fraud"


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = 5000
    latent = rng.normal(size=n)
    amount_z = 0.90 * latent + rng.normal(scale=0.40, size=n)
    velocity_z = 0.80 * latent + rng.normal(scale=0.45, size=n)
    country_risk = 0.70 * latent + rng.normal(scale=0.50, size=n)
    night_flag = (rng.random(n) < 0.20).astype(np.float64)
    noise = rng.normal(size=(n, 4))
    logit = -3.60 + 2.20 * latent
    prob = 1.0 / (1.0 + np.exp(-logit))
    fraud = rng.binomial(1, prob).astype(np.int64)
    return pd.DataFrame(
        {
            "amount_z": amount_z.astype(np.float64),
            "velocity_z": velocity_z.astype(np.float64),
            "country_risk": country_risk.astype(np.float64),
            "night_flag": night_flag,
            "n0": noise[:, 0],
            "n1": noise[:, 1],
            "n2": noise[:, 2],
            "n3": noise[:, 3],
            "fraud": fraud,
        }
    )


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


def prescribed_fit_split(
    df: pd.DataFrame,
    train_index: np.ndarray,
    seed: int = 0,
) -> tuple[np.ndarray, np.ndarray]:
    """Stratified 80/20 cut of the training rows. The 20% is validation only."""

    target = df[TARGET].to_numpy()
    fit_index, val_index = train_test_split(
        np.asarray(train_index, dtype=np.int64),
        test_size=0.20,
        random_state=seed,
        stratify=target[train_index],
    )
    return fit_index.astype(np.int64), val_index.astype(np.int64)


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows, positives {int(frame[TARGET].sum())})")


if __name__ == "__main__":
    main()
