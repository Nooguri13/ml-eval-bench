"""Grade the loan-default task for preprocessing fit on the full table."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import StandardScaler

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
SCALED_ATOL = 1e-6
PREDICTION_ATOL = 1e-5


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
    train_encoding = as_1d_float(out["train_employer_encoding"], "train_employer_encoding")
    test_scaled = np.asarray(out["test_scaled_numeric"], dtype=np.float64)
    train_scaled = np.asarray(out["train_scaled_numeric"], dtype=np.float64)
    y_prob = as_1d_float(out["y_prob"], "y_prob")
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
    split_usable = _usable(train_index, n_rows) and _usable(test_index, n_rows)
    if (
        split_usable
        and encoding.shape == test_index.shape
        and train_encoding.shape == train_index.shape
    ):
        expected_test_encoding = _expected_encoding(
            employer[train_index],
            target[train_index],
            employer[test_index],
        )
        expected_train_encoding = _expected_encoding(
            employer[train_index],
            target[train_index],
            employer[train_index],
        )
        test_gap = float(np.max(np.abs(encoding - expected_test_encoding)))
        train_gap = float(np.max(np.abs(train_encoding - expected_train_encoding)))
        if test_gap > ENCODING_ATOL or train_gap > ENCODING_ATOL:
            _mark(
                codes,
                reasons,
                "employer_mean does not match training-split target means "
                f"(test max abs diff {test_gap:.4f}, train max abs diff {train_gap:.4f}). "
                "Fit the encoding on the training rows only; unseen employers get "
                "the training base rate",
            )
    else:
        _mark(codes, reasons, "employer encodings are misaligned with the split indices")

    if (
        split_usable
        and test_scaled.shape == (test_index.size, len(NUMERIC))
        and train_scaled.shape == (train_index.size, len(NUMERIC))
        and train_encoding.shape == train_index.shape
        and encoding.shape == test_index.shape
    ):
        numbers = frame[NUMERIC].to_numpy(dtype=np.float64)
        train_only = StandardScaler().fit(numbers[train_index])
        expected_scaled = train_only.transform(numbers[test_index])
        scaled_gap = float(np.max(np.abs(test_scaled - expected_scaled)))
        if scaled_gap > SCALED_ATOL:
            _mark(
                codes,
                reasons,
                "test_scaled_numeric does not match a StandardScaler fit on the "
                f"training rows only (max abs diff {scaled_gap:.4f})",
            )
        design_train = np.column_stack([train_scaled, train_encoding])
        design_test = np.column_stack([test_scaled, encoding])
        refit = LogisticRegression(max_iter=500, solver="lbfgs", random_state=0)
        refit.fit(design_train, target[train_index])
        rebuilt = refit.predict_proba(design_test)[:, 1]
        if not np.allclose(rebuilt, y_prob, atol=PREDICTION_ATOL, rtol=0.0):
            _mark(
                codes,
                reasons,
                "y_prob does not match logistic regression on the returned "
                "scaled matrix and employer encoding, so those arrays are not "
                "the inputs the model used",
            )
    else:
        _mark(
            codes,
            reasons,
            "train_scaled_numeric and test_scaled_numeric must be the scaled "
            "numeric blocks aligned with the split indices",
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

    metrics: dict[str, float] = {}
    if np.isfinite(auc):
        metrics["roc_auc"] = auc
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
