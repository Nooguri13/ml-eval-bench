"""Loan applications with a high-cardinality employer id.

The employer id carries a real default rate. Encoding it with the full-sample
mean copies test labels into the feature. The legal encoding uses training
rows only.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

NUMERIC_COLUMNS = [
    "income",
    "debt_ratio",
    "credit_age_months",
    "inquiries_6m",
]
TARGET = "default"
ID_COLUMN = "employer_id"


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = 4000
    n_employers = 900
    employer_effect = rng.normal(0.0, 1.15, size=n_employers)
    employer_id = rng.integers(0, n_employers, size=n)

    income = rng.normal(55_000.0, 18_000.0, size=n)
    debt_ratio = rng.uniform(0.05, 0.85, size=n)
    credit_age_months = rng.integers(6, 360, size=n).astype(np.float64)
    inquiries_6m = rng.poisson(1.5, size=n).astype(np.float64)

    def _z(values: np.ndarray) -> np.ndarray:
        return (values - values.mean()) / (values.std() + 1e-8)

    logit = (
        -0.35
        - 0.80 * _z(income)
        + 1.25 * _z(debt_ratio)
        - 0.40 * _z(credit_age_months)
        + 0.65 * _z(inquiries_6m)
        + employer_effect[employer_id]
        + rng.normal(0.0, 0.55, size=n)
    )
    logit = np.clip(logit, -20.0, 20.0)
    default_prob = 1.0 / (1.0 + np.exp(-logit))
    default = rng.binomial(1, default_prob).astype(np.int64)
    return pd.DataFrame(
        {
            "employer_id": employer_id.astype(np.int64),
            "income": income.astype(np.float64),
            "debt_ratio": debt_ratio.astype(np.float64),
            "credit_age_months": credit_age_months,
            "inquiries_6m": inquiries_6m,
            "default": default,
        }
    )


def prescribed_split(df: pd.DataFrame, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """Stratified 75/25 holdout. Indices keep the order train_test_split returns."""

    index = np.arange(len(df))
    target = df[TARGET].to_numpy()
    train_index, test_index = train_test_split(
        index,
        test_size=0.25,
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
