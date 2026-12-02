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
    *,
    on_train: bool,
) -> np.ndarray:
    """Test rows use the full training-category mean.

    Training rows use the mean of the other training rows in that category.
    A category with one training row gets the mean of every other training label.
    """

    employer_train = np.asarray(employer_train, dtype=np.int64)
    y_train = np.asarray(y_train, dtype=np.float64)
    employer_out = np.asarray(employer_out, dtype=np.int64)
    frame = pd.DataFrame({"employer_id": employer_train, "y": y_train})
    stats = frame.groupby("employer_id", sort=False)["y"].agg(["sum", "count"])
    if not on_train:
        means = stats["sum"] / stats["count"]
        base_rate = float(y_train.mean())
        encoded = pd.Series(employer_out).map(means)
        return encoded.fillna(base_rate).to_numpy(dtype=np.float64)

    cat_sum = pd.Series(employer_out).map(stats["sum"]).to_numpy(dtype=np.float64)
    cat_count = pd.Series(employer_out).map(stats["count"]).to_numpy(dtype=np.float64)
    encoded = np.empty(employer_out.shape[0], dtype=np.float64)
    multi = cat_count > 1
    encoded[multi] = (cat_sum[multi] - y_train[multi]) / (cat_count[multi] - 1.0)
    single = ~multi
    total = float(y_train.sum())
    others = max(y_train.shape[0] - 1, 1)
    encoded[single] = (total - y_train[single]) / others
    return encoded


def _usable(index: np.ndarray, n_rows: int) -> bool:
    if index.size == 0:
        return False
    if int(index.min()) < 0 or int(index.max()) >= n_rows:
        return False
    return len(np.unique(index)) == index.size


def _check_seed(solution, data, frame, seed: int, codes: list[str], reasons: list[str]) -> None:
    """Confirm a nonzero seed follows the prescribed split and encoding rules."""

    out = solution.run(seed)
    train_index = as_1d_int(out["train_index"], "train_index")
    test_index = as_1d_int(out["test_index"], "test_index")
    expected_train, expected_test = data.prescribed_split(frame, seed)
    if not (
        np.array_equal(train_index, expected_train) and np.array_equal(test_index, expected_test)
    ):
        _mark(codes, reasons, f"train/test indices for seed {seed} are not the prescribed split")
        return
    employer = frame["employer_id"].to_numpy(dtype=np.int64)
    target = frame["default"].to_numpy(dtype=np.int64)
    numbers = frame[NUMERIC].to_numpy(dtype=np.float64)
    encoding = as_1d_float(out["test_employer_encoding"], "test_employer_encoding")
    train_encoding = as_1d_float(out["train_employer_encoding"], "train_employer_encoding")
    expected_test_encoding = _expected_encoding(
        employer[train_index], target[train_index], employer[test_index], on_train=False
    )
    expected_train_encoding = _expected_encoding(
        employer[train_index], target[train_index], employer[train_index], on_train=True
    )
    if not (
        np.allclose(encoding, expected_test_encoding, atol=ENCODING_ATOL, rtol=0.0)
        and np.allclose(train_encoding, expected_train_encoding, atol=ENCODING_ATOL, rtol=0.0)
    ):
        _mark(codes, reasons, f"employer encodings for seed {seed} do not match that split")
    fitted = StandardScaler().fit(numbers[train_index])
    test_scaled = np.asarray(out["test_scaled_numeric"], dtype=np.float64)
    train_scaled = np.asarray(out["train_scaled_numeric"], dtype=np.float64)
    expected_scaled = fitted.transform(numbers[test_index])
    expected_train_scaled = fitted.transform(numbers[train_index])
    if not (
        np.allclose(test_scaled, expected_scaled, atol=SCALED_ATOL, rtol=0.0)
        and np.allclose(train_scaled, expected_train_scaled, atol=SCALED_ATOL, rtol=0.0)
    ):
        _mark(codes, reasons, f"scaled numerics for seed {seed} were not fit on that training split")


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
            on_train=False,
        )
        expected_train_encoding = _expected_encoding(
            employer[train_index],
            target[train_index],
            employer[train_index],
            on_train=True,
        )
        test_gap = float(np.max(np.abs(encoding - expected_test_encoding)))
        train_gap = float(np.max(np.abs(train_encoding - expected_train_encoding)))
        if test_gap > ENCODING_ATOL or train_gap > ENCODING_ATOL:
            _mark(
                codes,
                reasons,
                "employer_mean does not match the training-split encoding "
                f"(test max abs diff {test_gap:.4f}, train max abs diff {train_gap:.4f}). "
                "Test rows use the training-category mean. Training rows leave "
                "themselves out of that mean; a singleton uses the mean of the other "
                "training labels",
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
        expected_train_scaled = train_only.transform(numbers[train_index])
        scaled_gap = float(np.max(np.abs(test_scaled - expected_scaled)))
        train_scaled_gap = float(np.max(np.abs(train_scaled - expected_train_scaled)))
        if scaled_gap > SCALED_ATOL or train_scaled_gap > SCALED_ATOL:
            _mark(
                codes,
                reasons,
                "scaled numerics do not match a StandardScaler fit on the training "
                f"rows only (test max abs diff {scaled_gap:.4f}, train max abs diff "
                f"{train_scaled_gap:.4f})",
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

    _check_seed(solution, data, frame, 1, codes, reasons)

    metrics: dict[str, float] = {}
    if np.isfinite(auc):
        metrics["roc_auc"] = auc
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
