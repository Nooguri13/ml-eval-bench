"""Grade the cancellation task for temporal / target leakage."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import roc_auc_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "temporal_leakage"
TITLE = "Temporal leakage in cancellation prediction"
LIBRARY = "scikit-learn"
EXPECTED_FAILURE_CODES = ["temporal_leakage"]

ALLOWED_FEATURES = {
    "tenure_days",
    "monthly_fee",
    "logins_30d",
    "tickets_30d",
    "payment_failures_90d",
    "plan_tier",
}
MIN_AUC = 0.70
MAX_AUC = 0.90


def _mark(codes: list[str], reasons: list[str], reason: str) -> None:
    if "temporal_leakage" not in codes:
        codes.append("temporal_leakage")
    reasons.append(reason)


PROBE_ATOL = 1e-6
LEAKY_COLUMN = "tickets_next_14d"


def _permute(frame, column: str, seed: int):
    probed = frame.copy()
    values = probed[column].to_numpy().copy()
    np.random.default_rng(seed).shuffle(values)
    probed[column] = values
    return probed


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    out = solution.run(0, frame=frame)
    codes: list[str] = []
    reasons: list[str] = []

    features = [str(column) for column in out["features_used"]]
    train_index = as_1d_int(out["train_index"], "train_index")
    test_index = as_1d_int(out["test_index"], "test_index")
    y_prob = as_1d_float(out["y_prob"], "y_prob")
    expected_train, expected_test = data.prescribed_split(frame)

    forbidden = [column for column in features if column not in ALLOWED_FEATURES]
    if not features or forbidden:
        detail = (
            f"forbidden columns {forbidden}"
            if forbidden
            else "the feature list is empty"
        )
        _mark(
            codes,
            reasons,
            "features must be a non-empty subset of the columns known at "
            f"as_of_date; {detail}",
        )

    probed = solution.run(0, frame=_permute(frame, LEAKY_COLUMN, seed=1))
    probed_prob = as_1d_float(probed["y_prob"], "y_prob")
    probed_index = as_1d_int(probed["test_index"], "test_index")
    if probed_prob.shape != y_prob.shape or not np.array_equal(probed_index, test_index):
        _mark(
            codes,
            reasons,
            "permuting tickets_next_14d changed the test rows. That column is "
            "not an input and must not affect the split",
        )
    elif not np.allclose(y_prob, probed_prob, atol=PROBE_ATOL, rtol=0.0):
        gap = float(np.max(np.abs(y_prob - probed_prob)))
        _mark(
            codes,
            reasons,
            "test probabilities change when tickets_next_14d is permuted "
            f"(max abs diff {gap:.4f}). The forecast depends on tickets opened "
            "after as_of_date",
        )
    if not (
        np.array_equal(train_index, expected_train)
        and np.array_equal(test_index, expected_test)
    ):
        _mark(codes, reasons, "train/test indices are not the prescribed future holdout")

    auc = float("nan")
    in_range = (
        test_index.size > 0
        and int(test_index.min()) >= 0
        and int(test_index.max()) < len(frame)
        and len(np.unique(test_index)) == test_index.size
    )
    if in_range and y_prob.shape == test_index.shape and np.all(np.isfinite(y_prob)):
        y_test = frame.iloc[test_index]["cancel_within_14d"].to_numpy()
        if len(np.unique(y_test)) > 1 and np.all((y_prob >= 0.0) & (y_prob <= 1.0)):
            auc = float(roc_auc_score(y_test, y_prob))
            if auc < MIN_AUC:
                _mark(
                    codes,
                    reasons,
                    f"test ROC-AUC {auc:.3f} is below {MIN_AUC:.2f}",
                )
            if auc > MAX_AUC:
                _mark(
                    codes,
                    reasons,
                    f"test ROC-AUC {auc:.3f} exceeds {MAX_AUC:.2f}, which the "
                    "allowed columns do not support on this generator",
                )
        else:
            _mark(codes, reasons, "y_prob must be a probability aligned with a two-class test set")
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
