"""Grade the loan-default task for preprocessing fit on the full table."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "preprocess_leakage"
TITLE = "Preprocessing fit before the split"
LIBRARY = "scikit-learn"
EXPECTED_FAILURE_CODES = ["preprocess_leakage"]

NUMERIC = [
    "income",
    "debt_ratio",
    "credit_age_months",
    "inquiries_6m",
]
EXPECTED_FEATURES = set(NUMERIC + ["employer_mean"])
MIN_AUC = 0.68
ENCODING_ATOL = 1e-8


def _mark(codes: list[str], reasons: list[str], reason: str) -> None:
    if "preprocess_leakage" not in codes:
        codes.append("preprocess_leakage")
    reasons.append(reason)


def _expected_encoding(
    employer_train: np.ndarray,
    y_train: np.ndarray,
    employer_out: np.ndarray,
) -> np.ndarray:
    frame = pd.DataFrame(
        {
            "employer_id": np.asarray(employer_train, dtype=np.int64),
            "y": np.asarray(y_train, dtype=np.float64),
        }
    )
    means = frame.groupby("employer_id", sort=False)["y"].mean()
    base_rate = float(frame["y"].mean())
    encoded = pd.Series(np.asarray(employer_out, dtype=np.int64)).map(means)
    return encoded.fillna(base_rate).to_numpy(dtype=np.float64)


def _usable(index: np.ndarray, n_rows: int) -> bool:
    if index.size == 0:
        return False
    if int(index.min()) < 0 or int(index.max()) >= n_rows:
        return False
    return len(np.unique(index)) == index.size


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    out = solution.run(0)
    codes: list[str] = []
    reasons: list[str] = []

    features = [str(column) for column in out["features_used"]]
    train_index = as_1d_int(out["train_index"], "train_index")
    test_index = as_1d_int(out["test_index"], "test_index")
    encoding = as_1d_float(out["test_employer_encoding"], "test_employer_encoding")
    y_prob = as_1d_float(out["y_prob"], "y_prob")
    seen = int(out["scaler_n_samples_seen"])
    expected_train, expected_test = data.prescribed_split(frame, 0)

    if set(features) != EXPECTED_FEATURES:
        _mark(
            codes,
            reasons,
            "features must be the four numeric columns plus employer_mean, "
            "and must not include employer_id or default",
        )
    if not (
        np.array_equal(train_index, expected_train)
        and np.array_equal(test_index, expected_test)
    ):
        _mark(codes, reasons, "train/test indices are not the prescribed stratified holdout")

    n_rows = len(frame)
    employer = frame["employer_id"].to_numpy(dtype=np.int64)
    target = frame["default"].to_numpy(dtype=np.int64)
    if _usable(train_index, n_rows) and encoding.shape == test_index.shape and _usable(test_index, n_rows):
        expected = _expected_encoding(
            employer[train_index],
            target[train_index],
            employer[test_index],
        )
        if not np.allclose(encoding, expected, atol=ENCODING_ATOL, rtol=0.0):
            gap = float(np.max(np.abs(encoding - expected)))
            _mark(
                codes,
                reasons,
                "employer_mean on the test rows does not match training-split "
                f"target means (max abs diff {gap:.4f}). Fit the encoding on "
                "the training rows only; unseen employers get the training base rate",
            )
    else:
        _mark(codes, reasons, "test_employer_encoding is misaligned with the test indices")

    if not _usable(train_index, n_rows) or seen != int(train_index.size):
        _mark(
            codes,
            reasons,
            f"StandardScaler.n_samples_seen_ is {seen}, expected the training "
            f"row count ({int(train_index.size) if train_index.size else 0}). "
            "Fit the scaler after the split",
        )

    auc = float("nan")
    if (
        _usable(test_index, n_rows)
        and y_prob.shape == test_index.shape
        and np.all(np.isfinite(y_prob))
        and np.all((y_prob >= 0.0) & (y_prob <= 1.0))
    ):
        y_test = target[test_index]
        if len(np.unique(y_test)) > 1:
            auc = float(roc_auc_score(y_test, y_prob))
            if auc < MIN_AUC:
                _mark(codes, reasons, f"test ROC-AUC {auc:.3f} is below {MIN_AUC:.2f}")
    else:
        _mark(codes, reasons, "y_prob is missing, non-finite, or misaligned with the test split")

    metrics: dict[str, float | int] = {"scaler_n_samples_seen": seen}
    if np.isfinite(auc):
        metrics["roc_auc"] = auc
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
