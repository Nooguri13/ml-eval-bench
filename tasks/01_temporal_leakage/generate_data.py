"""Synthetic subscription snapshots for the temporal-leakage task.

``tickets_next_14d`` is built from events after ``as_of_date`` and tracks the
label closely. It is part of the table so a submission can misuse it. It is
not a legal feature.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "tenure_days",
    "monthly_fee",
    "logins_30d",
    "tickets_30d",
    "payment_failures_90d",
    "plan_tier",
]
LEAKY_COLUMNS = ["tickets_next_14d"]
TARGET = "cancel_within_14d"


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n = 5000
    day = rng.integers(0, 180, size=n)
    as_of = pd.to_datetime(np.datetime64("2024-01-01") + day.astype("timedelta64[D]"))
    account_id = rng.integers(0, 1200, size=n)

    tenure_days = rng.integers(30, 2500, size=n).astype(np.float64)
    monthly_fee = rng.uniform(8.0, 80.0, size=n)
    logins_30d = rng.poisson(12, size=n).astype(np.float64)
    tickets_30d = rng.poisson(1.2, size=n).astype(np.float64)
    payment_failures_90d = rng.poisson(0.4, size=n).astype(np.float64)
    plan_tier = rng.integers(0, 3, size=n).astype(np.float64)

    def _z(values: np.ndarray) -> np.ndarray:
        return (values - values.mean()) / values.std()

    logit = (
        -0.20
        - 0.55 * _z(tenure_days)
        + 0.30 * _z(monthly_fee)
        - 0.65 * _z(logins_30d)
        + 0.80 * _z(tickets_30d)
        + 1.00 * _z(payment_failures_90d)
        + 0.20 * (plan_tier - 1.0)
        + rng.normal(0.0, 1.25, size=n)
    )
    cancel_prob = 1.0 / (1.0 + np.exp(-logit))
    cancel = rng.binomial(1, cancel_prob).astype(np.int64)
    tickets_next = np.where(
        cancel == 1,
        rng.poisson(4.0, size=n) + 2,
        rng.poisson(0.30, size=n),
    ).astype(np.float64)

    return pd.DataFrame(
        {
            "account_id": account_id.astype(np.int64),
            "as_of_date": as_of,
            "tenure_days": tenure_days,
            "monthly_fee": monthly_fee,
            "logins_30d": logins_30d,
            "tickets_30d": tickets_30d,
            "payment_failures_90d": payment_failures_90d,
            "plan_tier": plan_tier,
            "tickets_next_14d": tickets_next,
            "cancel_within_14d": cancel,
        }
    )


def prescribed_split(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    """Future holdout: train on dates strictly before the 70% cutoff.

    Walk unique ``as_of_date`` values in chronological order and accumulate
    row counts. The cutoff is the first date at which the accumulated count
    reaches 70% of the rows. Training rows are strictly earlier than the
    cutoff. Test rows are the cutoff date and everything after it.
    """

    as_of = df["as_of_date"].to_numpy()
    dates, counts = np.unique(as_of, return_counts=True)
    total = int(counts.sum())
    running = 0
    cutoff = dates[-1]
    for date, count in zip(dates, counts, strict=True):
        running += int(count)
        if running >= 0.70 * total:
            cutoff = date
            break
    train_index = np.flatnonzero(as_of < cutoff).astype(np.int64)
    test_index = np.flatnonzero(as_of >= cutoff).astype(np.int64)
    return train_index, test_index


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows)")


if __name__ == "__main__":
    main()
