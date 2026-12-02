"""Hospital visits. Several visits share a patient_id and a patient-level risk.

A split that places two visits from the same patient on opposite sides of a
fold lets the model score a patient it has already seen. The legal split
keeps every patient entirely on one side of each fold.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "age",
    "labs_score",
    "prior_visits",
    "comorbidity_count",
    "med_count",
]
TARGET = "readmitted"
GROUP = "patient_id"
N_SPLITS = 5


def generate(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n_patients = 300
    visits = 5
    n = n_patients * visits
    patient_id = np.repeat(np.arange(n_patients, dtype=np.int64), visits)
    latent = rng.normal(0.0, 1.0, size=n_patients)
    age = np.clip(rng.normal(58.0, 14.0, size=n_patients), 18.0, 95.0)
    age = np.repeat(age, visits)

    latent_row = np.repeat(latent, visits)
    labs_score = latent_row + rng.normal(0.0, 0.55, size=n)
    prior_visits = np.tile(np.arange(visits, dtype=np.float64), n_patients)
    comorbidity = np.clip(latent_row * 0.8 + rng.normal(1.6, 0.5, size=n), 0.0, None)
    med_count = rng.poisson(3, size=n).astype(np.float64) + np.clip(latent_row, 0.0, None)

    def _z(values: np.ndarray) -> np.ndarray:
        return (values - values.mean()) / (values.std() + 1e-8)

    logit = (
        -0.15
        + 1.20 * latent_row
        + 0.40 * _z(labs_score)
        + 0.25 * _z(comorbidity)
        + 0.15 * _z(prior_visits)
        + rng.normal(0.0, 0.55, size=n)
    )
    readmit_prob = 1.0 / (1.0 + np.exp(-np.clip(logit, -20.0, 20.0)))
    readmitted = rng.binomial(1, readmit_prob).astype(np.int64)
    return pd.DataFrame(
        {
            "patient_id": patient_id,
            "age": age.astype(np.float64),
            "labs_score": labs_score.astype(np.float64),
            "prior_visits": prior_visits.astype(np.float64),
            "comorbidity_count": comorbidity.astype(np.float64),
            "med_count": med_count.astype(np.float64),
            "readmitted": readmitted,
        }
    )


def main() -> None:
    frame = generate()
    out = Path(__file__).resolve().parent / "data" / "dataset.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(out, index=False)
    print(f"wrote {out} ({len(frame)} rows)")


if __name__ == "__main__":
    main()
